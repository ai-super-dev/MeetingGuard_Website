"use client";

/*
 * The calendar and task sync done by the server (W6 Google, W7 Microsoft),
 * connected from the web (W4): the app's syncConnect callable. One connection
 * per provider holds two parts, the calendar and the tasks. Status lives only
 * on the server (serverSync/{uid} is not readable), so it is asked with
 * op "status"; the task list new tasks go to is the app's own preference
 * (gtasksListId/gtasksListName, todoListId/todoListName).
 *
 * A sign-in leaves the site: "start" answers the provider's address, and the
 * browser comes back to this page with "#sync=pending&completion=<code>"
 * (finished here with op "complete"), "#sync=cancelled" or
 * "#sync=error&reason=<reason>".
 */

import { LIVE } from "./config";

export type Provider = "google" | "microsoft";
export type Part = "calendar" | "tasks";
export type PartState = "off" | "adopting" | "active" | "reconnect";
export const PARTS: readonly Part[] = ["calendar", "tasks"];

export type ProviderStatus = {
  account: string | null;
  calendar: PartState;
  tasks: PartState;
  connectedAt: string | null;
  lastSyncAt: string | null;
  tasksLastSyncAt: string | null;
  /** Phones that still have to open the app once before the server takes over. */
  pendingPhones: number;
  /** The chosen list is gone at the provider (its id), so tasks wait for another one. */
  tasksListGone: string | null;
  /** Microsoft only: its sync is done by the server (the card shows only then, as in the app). */
  synced: boolean;
};

export type SyncStatus = {
  available: boolean;
  google: ProviderStatus;
  /** Present only when Microsoft is set up on the server. */
  microsoft: ProviderStatus | null;
  /** Which calendar sends the invitations when both are synced by the server (null: Google). */
  invitationsFrom: "google" | "outlook" | null;
};

export type TaskList = { id: string; name: string; isDefault: boolean };

export type Completed = { result: "connected" | "error"; reason: string | null };

/** A failed call: the server's reason when it gave one. */
export class SyncError extends Error {
  constructor(
    readonly reason: string,
    readonly code: string,
  ) {
    super(reason);
  }
}

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const strOrNull = (v: unknown) => (typeof v === "string" && v ? v : null);
const STATES: readonly PartState[] = ["off", "adopting", "active", "reconnect"];
const state = (v: unknown): PartState => (STATES.includes(v as PartState) ? (v as PartState) : "off");

function toProvider(v: unknown): ProviderStatus {
  const p = obj(v);
  return {
    account: strOrNull(p.account),
    calendar: state(p.calendar),
    tasks: state(p.tasks),
    connectedAt: strOrNull(p.connectedAt),
    lastSyncAt: strOrNull(p.lastSyncAt),
    tasksLastSyncAt: strOrNull(p.tasksLastSyncAt),
    pendingPhones: typeof p.pendingPhones === "number" && p.pendingPhones > 0 ? Math.floor(p.pendingPhones) : 0,
    tasksListGone: strOrNull(p.tasksListGone),
    synced: p.synced === true,
  };
}

function toStatus(r: Raw): SyncStatus {
  const providers = obj(r.providers);
  const from = r.invitationsFrom;
  return {
    available: r.available === true,
    google: toProvider(providers.google),
    microsoft: providers.microsoft && typeof providers.microsoft === "object" ? toProvider(providers.microsoft) : null,
    invitationsFrom: from === "google" || from === "outlook" ? from : null,
  };
}

const CALL_MS = 30_000;

async function call(data: Raw): Promise<Raw> {
  if (!LIVE) throw new SyncError("not_enabled", "not_enabled");
  try {
    return obj(await (await import("./firebase")).callFunction("syncConnect", data, CALL_MS));
  } catch (error) {
    const e = obj(error);
    // not deployed (functions/not-found), as the phone reads it: not available
    const code = typeof e.code === "string" ? e.code : "unknown";
    const reason = strOrNull(obj(e.details).reason) ?? (code === "functions/not-found" ? "not_enabled" : "upstream_error");
    throw new SyncError(reason, code);
  }
}

/** A sign-in started here: which one, so the page it comes back to can say what was connected. */
const STARTED_KEY = "mg-sync-started";

export function rememberStart(provider: Provider, parts: readonly Part[]) {
  try {
    sessionStorage.setItem(STARTED_KEY, JSON.stringify({ provider, parts }));
  } catch {}
}

/** The sign-in started here, without forgetting it (takeStart forgets it). */
export function peekStart(): { provider: Provider; parts: Part[] } | null {
  try {
    const raw = typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(STARTED_KEY);
    const v = obj(raw ? JSON.parse(raw) : null);
    const provider = v.provider === "microsoft" ? "microsoft" : v.provider === "google" ? "google" : null;
    const parts = Array.isArray(v.parts) ? PARTS.filter((p) => (v.parts as unknown[]).includes(p)) : [];
    return provider && parts.length ? { provider, parts } : null;
  } catch {
    return null;
  }
}

export function takeStart(): { provider: Provider; parts: Part[] } | null {
  const started = peekStart();
  try {
    sessionStorage.removeItem(STARTED_KEY);
  } catch {}
  return started;
}

export const serverSync = {
  /**
   * Dusko (Dec 29): the web app was opened or came back to the front. The server then checks
   * Google Tasks at once. Fire and forget: nothing on the page depends on the answer, and a server
   * that does not know `opened` simply answers the status.
   */
  opened: async (): Promise<void> => {
    try {
      await call({ op: "status", opened: true });
    } catch {}
  },
  /** The status of both providers; `available` false outside the pilot or with the sync off. */
  status: async (): Promise<SyncStatus> => {
    try {
      return toStatus(await call({ op: "status" }));
    } catch (error) {
      if (error instanceof SyncError && (error.reason === "not_enabled" || error.reason === "not_allowed" || error.reason === "unauthenticated")) {
        return { available: false, google: toProvider({}), microsoft: null, invitationsFrom: null };
      }
      throw error;
    }
  },
  /** The provider's sign-in for these parts (and the ones already connected), coming back to `returnTo`. */
  start: async (provider: Provider, parts: readonly Part[], returnTo: string): Promise<string> => {
    const r = await call({ op: "start", provider, parts: [...parts], target: "web", returnTo });
    const url = r.authorizeUrl;
    if (typeof url !== "string" || !url.startsWith("https://")) throw new SyncError("upstream_error", "no_address");
    return url;
  },
  /** The one-time code the sign-in came back with (5 minutes, the same account). */
  complete: async (completion: string): Promise<{ status: SyncStatus; completed: Completed }> => {
    const r = await call({ op: "complete", completion });
    const c = obj(r.completed);
    return { status: toStatus(r), completed: { result: c.result === "connected" ? "connected" : "error", reason: strOrNull(c.reason) } };
  },
  /** Switches these parts off (the sealed sign-in goes when no part is left). */
  disconnect: async (provider: Provider, parts: readonly Part[]): Promise<SyncStatus> => toStatus(await call({ op: "disconnect", provider, parts: [...parts] })),
  /** The provider's task lists, read live (at most 30 times an hour): only when the choice opens. */
  taskLists: async (provider: Provider): Promise<TaskList[]> => {
    const r = await call({ op: "taskLists", provider });
    return (Array.isArray(r.taskLists) ? r.taskLists : [])
      .map((x) => {
        const l = obj(x);
        return { id: typeof l.id === "string" ? l.id : "", name: typeof l.name === "string" ? l.name.trim() : "", isDefault: l.isDefault === true };
      })
      .filter((l) => l.id && l.name);
  },
  /** Which calendar sends the invitations when both are synced by the server. */
  invitations: async (from: "google" | "outlook"): Promise<SyncStatus> => toStatus(await call({ op: "invitations", invitationsFrom: from })),
};

/** The parts this connection holds (anything but off): what "stop" switches off. */
export const heldParts = (p: ProviderStatus): Part[] => PARTS.filter((part) => p[part] !== "off");
