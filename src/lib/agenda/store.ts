"use client";

/*
 * The web agenda's data. Every read and write goes through this file.
 *
 * With a Firebase config (config.ts) it signs in to the app's accounts and
 * reads and writes the app's own records, live both ways. Without one, a
 * preview account is kept in this browser with sample data, through the same
 * functions, so the screens don't know the difference.
 *
 * Writes follow the app's data layer (src/services/data/engine.ts): whole
 * documents, the newest version wins, and deleted meetings stay as an empty
 * record so every device can sync the deletion.
 *
 * The website can't reach Google Calendar or Outlook (their tokens stay on the
 * phone), so every meeting it saves carries `pushPending: true`. The app treats
 * such a meeting like a change made in the app: it sends it to the calendars,
 * creates the Meet link, emails the invitations or cancellations, and then
 * writes `pushPending: false`. The website never clears the field itself.
 *
 * Tasks work the same way (the app's ARCHITECTURE section 32): every task the
 * website creates or changes carries `pushPending: true` with a new
 * `updatedAt`, and the app sends it to Microsoft To Do and Google Tasks. A task
 * deleted here is a plain delete; the app removes its copies from the links it
 * keeps. The app's own task fields (source, external) are written back as read.
 */

import { useSyncExternalStore } from "react";
import type { Lang } from "@/lib/routes";
import { LIVE } from "./config";
import type * as Remote from "./firebase";
import { MicrosoftError, requestMicrosoftIdToken } from "./microsoft";
import { applyMeetingPatch, applyTaskPatch, buildMeeting, buildNote, buildTask, DEFAULT_PREFERENCES, FREE, isAppPreferences, meetingToDoc, nextTimestamp, noteToDoc, parseEntitlement, parseMeeting, parseNote, parsePreferences, parseTask, taskToDoc, tombstoneMeeting } from "./records";
import { reconcileAnchor, splitRecurrenceAt, withOverride } from "./recurrence";
import { addDays, dayKey, deviceZone, fromZoned, setClock, timeKey, weekStart } from "./time";
import type { LinkState } from "./conference";
import { readCounters, utcDay, type UsageCounters } from "./usage";
import { reportOff, reportVisit, setStatsChoice } from "./usageStats";
import type { Calendar, Entitlement, InviteAnswer, Meeting, MeetingInput, MeetingPatch, Note, NoteInput, NotePatch, Plan, Preferences, PreferencesPatch, RecurrenceOverride, Task, TaskInput, TaskPatch, User } from "./types";

/** What the screens read: `ready` is false until the session and first records are known. */
export type AgendaState = {
  ready: boolean;
  /** The first records couldn't be loaded. */
  loadFailed: boolean;
  user: User | null;
  entitlement: Entitlement;
  /** Without deleted meetings. */
  meetings: Meeting[];
  tasks: Task[];
  /** Personal notes (the app's Notes screen); `notesReady` is false until they are loaded. */
  notes: Note[];
  notesReady: boolean;
  prefs: Preferences;
  /** The zone chosen on this browser; "" follows this device. */
  zone: string;
  /** The server's Zoom links: null while unknown, or when this account can't use them. */
  zoom: boolean | null;
  /** Meetings whose Zoom link couldn't be created in this session. */
  zoomFailed: string[];
  /** Tasks being marked done or not done right now (their round box spins until the save ends). */
  savingTasks: string[];
};

const ZONE_KEY = "mg-agenda-zone";
const DEMO_KEY = "mg-agenda-preview";
const DELETED_KEY = "mg-agenda-deleted";

const BLANK: Omit<AgendaState, "zone"> = { ready: false, loadFailed: false, user: null, entitlement: FREE, meetings: [], tasks: [], notes: [], notesReady: false, prefs: DEFAULT_PREFERENCES, zoom: null, zoomFailed: [], savingTasks: [] };
const SERVER: AgendaState = { ...BLANK, zone: "" };

let state: AgendaState = SERVER;
/** Every meeting, deleted ones included (writes need them; the screens don't). */
let allMeetings: Meeting[] = [];
let started = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function setState(next: Partial<AgendaState>) {
  // every time on the page follows the account's time format
  if (next.prefs && next.prefs.use24HourClock !== state.prefs.use24HourClock) setClock(next.prefs.use24HourClock);
  state = { ...state, ...next };
  emit();
}

function setMeetings(all: Meeting[]) {
  allMeetings = all;
  setState({ meetings: all.filter((m) => m.deletedAt === null) });
}

function readZone() {
  try {
    return localStorage.getItem(ZONE_KEY) ?? "";
  } catch {
    return "";
  }
}

/* ---------- Session ---------- */

let remote: typeof Remote | null = null;
const loadRemote = async () => (remote ??= await import("./firebase"));

let stopListening: (() => void) | null = null;
let loaded = { meetings: false, tasks: false, preferences: false };
/** How long the account check may wait for the server before the "couldn't load" screen shows. */
const ACCOUNT_CHECK_MS = 15_000;

/** A version on this browser that is newer than the server's stays until the server catches up. */
function merged<T extends { id: string; updatedAt: string }>(local: T[], incoming: T[]) {
  const before = new Map(local.map((x) => [x.id, x]));
  return incoming.map((x) => {
    const mine = before.get(x.id);
    return mine && Date.parse(mine.updatedAt) > Date.parse(x.updatedAt) ? mine : x;
  });
}

function markLoaded(kind: keyof typeof loaded) {
  loaded[kind] = true;
  if (loaded.meetings && loaded.tasks && loaded.preferences && !state.ready) setState({ ready: true });
}

/** The site's language, from the address (the Spanish pages live under /es). */
const pageLang = (): Lang => (typeof window !== "undefined" && /^\/es(\/|$)/.test(window.location.pathname) ? "es" : "en");

let stopNotes: (() => void) | null = null;

/** The notes come on their own listener: a problem there never blocks the agenda. */
function listenNotes(r: typeof Remote, uid: string) {
  stopNotes?.();
  stopNotes = r.listenNotes(
    uid,
    (docs) => {
      if (state.user?.uid !== uid) return;
      setState({ notes: merged(state.notes, docs.flatMap((d) => parseNote(d.id, d.data) ?? [])), notesReady: true });
    },
    () => state.user?.uid === uid && setState({ notesReady: true }),
  );
}

function startLive() {
  void loadRemote().then((r) => {
    r.onUser((user) => {
      stopListening?.();
      stopListening = null;
      stopNotes?.();
      stopNotes = null;
      loaded = { meetings: false, tasks: false, preferences: false };
      allMeetings = [];
      if (!user) {
        setState({ ...BLANK, ready: true });
        return;
      }
      // nothing shows until the account's settings record is there
      setState({ ...BLANK, user });
      let admitted = false;
      let creating = false;
      const admit = () => {
        admitted = true;
        void r.ensureProfile(user, new Date().toISOString()).catch(() => {});
        listenNotes(r, user.uid);
        // as in the app, an account that isn't verified only pastes Zoom links
        if (user.verified) {
          void r.zoomStatus().then(
            (zoom) => state.user?.uid === user.uid && setState({ zoom }),
            () => {},
          );
        }
      };
      // offline at the start: the "couldn't load" screen
      const waited = setTimeout(() => {
        if (!admitted && state.user?.uid === user.uid) setState({ ready: true, loadFailed: true });
      }, ACCOUNT_CHECK_MS);
      stopListening = r.listen(user.uid, {
        meetings: (docs) => {
          const parsed = docs.flatMap((d) => parseMeeting(d.id, d.data) ?? []);
          setMeetings(merged(allMeetings, parsed));
          markLoaded("meetings");
        },
        tasks: (docs) => {
          const parsed = docs.flatMap((d) => parseTask(d.id, d.data) ?? []);
          setState({ tasks: merged(state.tasks, parsed) });
          markLoaded("tasks");
        },
        entitlement: (data) => setState({ entitlement: parseEntitlement(data) }),
        preferences: (data, fromCache) => {
          if (!isAppPreferences(data)) {
            // not loaded from the server yet is not "missing"
            if (fromCache || creating) return;
            // a new account (made here, or never opened in the app): its profile and the app's
            // default settings are written now, as the app does on its first start
            creating = true;
            void r.createAccountRecords(user, { language: pageLang(), timezone: deviceZone(), now: new Date().toISOString() }).catch(() => {
              creating = false;
              clearTimeout(waited);
              if (state.user?.uid === user.uid) setState({ ready: true, loadFailed: true });
            });
            return;
          }
          setState({ prefs: parsePreferences(data) });
          if (!admitted) {
            clearTimeout(waited);
            admit();
            markLoaded("preferences");
          }
        },
        error: () => {
          clearTimeout(waited);
          setState({ ready: true, loadFailed: true });
        },
      });
    });
  });
}

function start() {
  if (started) return;
  started = true;
  state = { ...state, zone: readZone() };
  if (LIVE) startLive();
  else startDemo();
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => state;

/** The signed-in user's agenda, live. */
export function useAgenda(): AgendaState {
  return useSyncExternalStore(subscribe, read, () => SERVER);
}

/** The same, outside React (the AI chat follows the signed-in user and the records with it). */
export const subscribeAgenda = subscribe;
export const readAgenda = read;

/** The zone the agenda is shown in. */
export const displayZone = (s: Pick<AgendaState, "zone">) => s.zone || deviceZone();

/** Shows times in another zone on this browser only; the app keeps its own. */
export function setDisplayZone(zone: string) {
  try {
    if (zone) localStorage.setItem(ZONE_KEY, zone);
    else localStorage.removeItem(ZONE_KEY);
  } catch {}
  setState({ zone });
}

/** Which calendar a meeting shows under. */
export function calendarOf(m: Pick<Meeting, "source">): Calendar {
  return m.source === "google" || m.source === "outlook" || m.source === "device" ? m.source : "meetingguard";
}

/** The meeting's join link, if it has one. */
export function joinUrl(m: Pick<Meeting, "conference" | "location">) {
  const url = m.conference?.url ?? m.location?.virtualUrl ?? null;
  return url && /^https?:\/\//i.test(url) ? url : null;
}

/** What creates video-call links for this account (see conference.ts). */
export const linkState = (s: Pick<AgendaState, "prefs" | "meetings" | "zoom">): LinkState => ({
  google: s.prefs.googleCalendarSyncEnabled,
  outlook: s.meetings.some((m) => m.source === "outlook" || !!m.external.outlookEventId),
  zoom: s.zoom,
});

/** The meeting also lives in another calendar. */
export function isLinkedElsewhere(m: Pick<Meeting, "source" | "external">) {
  return calendarOf(m) !== "meetingguard" || !!m.external.googleEventId || !!m.external.outlookEventId;
}

/** A change made here that the phone hasn't picked up after this long gets a nudge to open the app. */
const PHONE_LATE_MS = 24 * 60 * 60 * 1000;

/**
 * Where the meeting stands with the phone, as last reported in its record:
 * waiting for the app to send a change made here (late after a day), or
 * placed on Google Calendar or Outlook. Never more than the record says.
 */
export function phoneStatus(m: Pick<Meeting, "pushPending" | "external" | "updatedAt">, now: number): "waiting" | "late" | "google" | "outlook" | null {
  if (m.pushPending) return now - Date.parse(m.updatedAt) > PHONE_LATE_MS ? "late" : "waiting";
  if (m.external.googleEventId) return "google";
  if (m.external.outlookEventId) return "outlook";
  return null;
}

/** A service that the website's changes reach through the app on the phone. */
export type SyncPlace = "todo" | "gtasks" | "google" | "outlook";

/**
 * The quiet sync mark on a task or meeting row: on its way (the app hasn't
 * sent it yet), late (still not sent after a day: open the app), or synced,
 * with the services it's in. Only what the record says, never a guess.
 */
export type SyncStatus = {
  state: "syncing" | "late" | "synced";
  places: SyncPlace[];
  /** Saved in the last couple of minutes: the arrow in the cloud moves, then rests. */
  fresh: boolean;
};

/** How long after a save the sync mark keeps moving. */
export const SYNC_FRESH_MS = 2 * 60 * 1000;

function pending(updatedAt: string, places: SyncPlace[], now: number): SyncStatus {
  const age = now - Date.parse(updatedAt);
  return age > PHONE_LATE_MS ? { state: "late", places, fresh: false } : { state: "syncing", places, fresh: age < SYNC_FRESH_MS };
}

/**
 * A task's sync with Microsoft To Do and Google Tasks. Nothing while neither is
 * turned on in the app, and nothing on a done task that is already there.
 */
export function taskSync(
  t: Pick<Task, "pushPending" | "external" | "updatedAt" | "status">,
  prefs: Pick<Preferences, "todoListId" | "gtasksListId">,
  now: number,
): SyncStatus | null {
  if (t.pushPending) {
    const places: SyncPlace[] = [];
    if (prefs.todoListId) places.push("todo");
    if (prefs.gtasksListId) places.push("gtasks");
    return places.length ? pending(t.updatedAt, places, now) : null;
  }
  if (t.status === "done") return null;
  // the app writes the ids once the task really exists there
  const has = (key: string) => typeof t.external?.[key] === "string" && t.external[key] !== "";
  const places: SyncPlace[] = [];
  if (has("todoTaskId")) places.push("todo");
  if (has("gtasksTaskId")) places.push("gtasks");
  return places.length ? { state: "synced", places, fresh: false } : null;
}

/**
 * A meeting's sync with Google Calendar and Outlook. A change made here is on
 * its way even with no calendar connected (the app still sends invitations and
 * creates the Meet link). Synced marks only on Meeting Guard AI's own meetings:
 * an imported one already says where it comes from.
 */
export function meetingSync(
  m: Pick<Meeting, "pushPending" | "external" | "updatedAt" | "source" | "status">,
  targets: { google: boolean; outlook: boolean },
  now: number,
): SyncStatus | null {
  if (m.pushPending) {
    return pending(m.updatedAt, (["google", "outlook"] as const).filter((p) => targets[p]), now);
  }
  if (m.status === "cancelled" || calendarOf(m) !== "meetingguard") return null;
  const places: SyncPlace[] = [];
  if (m.external.googleEventId) places.push("google");
  if (m.external.outlookEventId) places.push("outlook");
  return places.length ? { state: "synced", places, fresh: false } : null;
}

/* ---------- Sign in ---------- */

export type AuthCode = "wrongPassword" | "emailInUse" | "weakPassword" | "network" | "tooMany" | "popupBlocked" | "otherMethod" | "otherAccount" | "disabled" | "unavailable" | "generic";

/** A sign-in that failed, with the reason the screen turns into words; "cancelled" shows nothing. */
export class AuthError extends Error {
  constructor(public code: AuthCode | "cancelled") {
    super(code);
  }
}

/** The reason the app's server functions add to an error (details.reason). */
const reasonOf = (err: unknown) => (err as { details?: { reason?: unknown } })?.details?.reason;

function toAuthError(err: unknown): AuthError {
  if (err instanceof AuthError) return err;
  if (err instanceof MicrosoftError) return new AuthError(err.reason === "failed" ? "generic" : err.reason);
  // microsoftSignIn's answers
  if (reasonOf(err) === "email_in_use") return new AuthError("otherMethod");
  if (reasonOf(err) === "microsoft_not_configured") return new AuthError("unavailable");
  const code = (err as { code?: string })?.code ?? "";
  if (["functions/unavailable", "functions/deadline-exceeded"].includes(code)) return new AuthError("network");
  if (code === "auth/user-mismatch") return new AuthError("otherAccount");
  if (code === "auth/email-already-in-use") return new AuthError("emailInUse");
  if (code === "auth/weak-password") return new AuthError("weakPassword");
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email", "auth/missing-password"].includes(code)) return new AuthError("wrongPassword");
  if (["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(code)) return new AuthError("cancelled");
  if (code === "auth/network-request-failed") return new AuthError("network");
  if (code === "auth/too-many-requests") return new AuthError("tooMany");
  if (code === "auth/popup-blocked") return new AuthError("popupBlocked");
  if (code === "auth/account-exists-with-different-credential") return new AuthError("otherMethod");
  if (code === "auth/user-disabled") return new AuthError("disabled");
  if (["auth/operation-not-allowed", "auth/unauthorized-domain", "auth/configuration-not-found"].includes(code)) return new AuthError("unavailable");
  return new AuthError("generic");
}

const signedIn = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (err) {
    throw toAuthError(err);
  }
};

/**
 * Called when the sign-in page opens: downloads the sign-in code and its helper
 * frame now, so the click itself only opens the window. Opened late (after a
 * first-visit download), the window is blocked, mostly with ad blockers.
 */
export function prepareSignIn() {
  if (!LIVE) return;
  void loadRemote()
    .then((r) => r.prepareSignIn())
    .catch(() => {});
}

/** Google and Apple create the account on a first sign-in; its records are written once it is signed in (startLive). */
export async function signInWithGoogle(lang: Lang) {
  if (!LIVE) return demoSignIn({ uid: "preview-google", name: "Alex Morgan", email: "alex.morgan@gmail.com", providers: ["google.com"] }, lang);
  const r = await loadRemote();
  await signedIn(r.signInGoogle);
}

export async function signInWithApple(lang: Lang) {
  if (!LIVE) return demoSignIn({ uid: "preview-apple", name: "Alex Morgan", email: "alex.morgan@icloud.com", providers: ["apple.com"] }, lang);
  const r = await loadRemote();
  await signedIn(r.signInApple);
}

/**
 * Microsoft's window, then the app's server: the same account as in the app, or
 * a new one, as in the app. The window opens before anything is awaited, or the
 * browser blocks it.
 */
export async function signInWithMicrosoft(lang: Lang) {
  if (!LIVE) return demoSignIn({ uid: "preview-microsoft", name: "Alex Morgan", email: "alex.morgan@outlook.com", providers: ["microsoft.com"] }, lang);
  const identity = requestMicrosoftIdToken();
  try {
    const [r, m] = await Promise.all([loadRemote(), identity]);
    await r.signInMicrosoft(m);
  } catch (err) {
    throw toAuthError(err);
  }
}

export async function signInWithPassword(email: string, password: string, lang: Lang) {
  if (!LIVE) {
    if (password.length < 6) throw new AuthError("wrongPassword");
    const name = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    return demoSignIn({ uid: "preview-password", name, email, providers: ["password"] }, lang);
  }
  const r = await loadRemote();
  await signedIn(() => r.signInPassword(email, password));
}

/** A new email account, as in the app: the name, then a verification email. Its records follow once it is signed in. */
/** Session key: the address a new account was just made with, for the first steps' notice (src/components/agenda/Onboarding.tsx). */
export const SIGNED_UP_KEY = "mg-signed-up";

export async function signUpWithPassword(name: string, email: string, password: string, lang: Lang) {
  if (!LIVE) {
    if (password.length < 6) throw new AuthError("weakPassword");
    return demoSignIn({ uid: "preview-password", name, email, providers: ["password"], verified: false }, lang, true);
  }
  const r = await loadRemote();
  await signedIn(() => r.createPasswordAccount(name, email, password, lang));
}

/** Sends the verification email again. */
export async function resendVerification(lang: Lang) {
  if (!LIVE) return;
  const r = await loadRemote();
  await r.resendVerification(lang);
}

/** Checks the account again (after the link in the verification email); true once it is verified. */
export async function checkVerified(): Promise<boolean> {
  if (!LIVE) {
    if (state.user) setDemo({ user: { ...state.user, verified: true } });
    return true;
  }
  const r = await loadRemote();
  const user = await r.refreshUser();
  if (user && state.user?.uid === user.uid) setState({ user: { ...state.user, verified: user.verified } });
  return !!user?.verified;
}

/** Says the same whether or not the address has an account, so it can't be used to find accounts. */
export async function sendPasswordReset(email: string) {
  if (!LIVE) return;
  const r = await loadRemote();
  try {
    await r.sendReset(email);
  } catch (err) {
    const e = toAuthError(err);
    if (e.code !== "wrongPassword") throw e;
  }
}

/** True once, right after the account was deleted (the sign-in page says so). */
export function takeDeletedNotice() {
  try {
    const deleted = sessionStorage.getItem(DELETED_KEY) === "1";
    sessionStorage.removeItem(DELETED_KEY);
    return deleted;
  } catch {
    return false;
  }
}

/** Nothing stays on this device after signing out. */
export async function signOut() {
  if (!LIVE) return setDemo({ user: null });
  const r = await loadRemote();
  // no desktop notification may reach this computer for the account that leaves (S8); at most 4 s
  await Promise.race([import("./webPush").then((w) => w.forgetWebPush()).catch(() => undefined), new Promise((done) => setTimeout(done, 4000))]);
  await r.signOut();
}

/**
 * Deletes the account and everything in it through the app's own server
 * function, which requires a recent sign-in: Google, Apple and Microsoft
 * accounts confirm in a window, email accounts with their password.
 */
export async function deleteAccount(password?: string) {
  if (LIVE) {
    // Microsoft's window opens first, before anything is awaited
    const microsoft = state.user?.providers.includes("microsoft.com") ? requestMicrosoftIdToken() : null;
    const r = await loadRemote();
    try {
      if (microsoft) await r.reauthenticateMicrosoft(await microsoft);
      else await r.reauthenticate(password);
    } catch (err) {
      throw toAuthError(err);
    }
    await r.deleteAccount();
  } else {
    try {
      localStorage.removeItem(DEMO_KEY);
    } catch {}
    allMeetings = [];
    setState({ ...BLANK, ready: true });
  }
  try {
    sessionStorage.setItem(DELETED_KEY, "1");
  } catch {}
}

/* ---------- Settings shared with the app ---------- */

/**
 * Saves settings to the account, as the app's Settings does: the phone picks
 * them up when it syncs and reschedules its alerts. Shown here at once.
 */
export async function updatePreferences(patch: PreferencesPatch) {
  const uid = requireUid();
  const previous = state.prefs;
  const updatedAt = stamp(previous.updatedAt);
  setState({ prefs: { ...previous, ...patch, updatedAt } });
  if (!LIVE) return persistDemo();
  try {
    const r = await loadRemote();
    await r.savePreferences(uid, patch, updatedAt);
  } catch (err) {
    if (state.user?.uid === uid && state.prefs.updatedAt === updatedAt) setState({ prefs: previous });
    throw err;
  }
}

export type { WhatsAppStatus } from "./firebase";

/** The WhatsApp assistant's link, from the app's server. */
export async function whatsappStatus(): Promise<Remote.WhatsAppStatus> {
  if (!LIVE) return { enabled: true, linked: false, linkedLast4: null, displayNumber: "+1 555 0100", deepLink: "https://wa.me/15550100" };
  const r = await loadRemote();
  return r.whatsappStatus();
}

/** W4: a code to send to the bot from WhatsApp, which links this account to that number. */
export async function whatsappLinkStart(): Promise<{ code: string; expiresAt: string }> {
  if (!LIVE) return { code: "123456", expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() };
  const r = await loadRemote();
  return r.whatsappLinkStart();
}

/** W4: unlinks the WhatsApp number. */
export async function whatsappUnlink(): Promise<boolean> {
  if (!LIVE) return true;
  const r = await loadRemote();
  return r.whatsappUnlink();
}

/** Why a WhatsApp call failed, for the message: too many codes today, or anything else. */
export function whatsappErrorKind(error: unknown): "rateLimited" | "unavailable" | "generic" {
  const e = (error ?? {}) as { code?: unknown; details?: { reason?: unknown } };
  const reason = e.details?.reason;
  const code = typeof e.code === "string" ? e.code.replace(/^functions\//, "") : "";
  if (reason === "rate_limited" || code === "resource-exhausted") return "rateLimited";
  if (reason === "not_configured" || code === "failed-precondition") return "unavailable";
  return "generic";
}

/* ---------- Profile: AI actions, notifications from the server, usage statistics ---------- */

/** The account's AI action counters (server-owned, readable by the owner). */
export async function readUsageCounters(): Promise<UsageCounters> {
  const uid = requireUid();
  if (!LIVE) return { introStartedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(), introUsed: 4, cycleKey: null, cycleUsed: 0, today: 1 };
  const r = await loadRemote();
  const [root, day] = await Promise.all([r.readDoc(`usage/${uid}`), r.readDoc(`usage/${uid}/days/${utcDay(Date.now())}`)]);
  return readCounters(root, day);
}

export type PushSettings = { assistant: boolean; guests: boolean; summaries: boolean; quietHours: boolean };
let demoPush: PushSettings = { assistant: true, guests: true, summaries: true, quietHours: true };

/** The server's notification switches (all devices of the account); with no change it only reads them. */
export async function pushSettings(change: Partial<PushSettings> = {}): Promise<PushSettings> {
  if (!LIVE) {
    demoPush = { ...demoPush, ...change };
    return demoPush;
  }
  const r = await loadRemote();
  const raw = (await r.callFunction("pushSettings", change, 15_000)) as { settings?: Record<string, unknown> };
  const v = raw?.settings ?? {};
  const b = (x: unknown) => x === true;
  return { assistant: b(v.assistant), guests: b(v.guests), summaries: b(v.summaries), quietHours: b(v.quietHours) };
}

const reportCall = async (data: unknown) => {
  if (!LIVE) return null;
  return (await loadRemote()).callFunction("reportActivity", data, 15_000);
};

/** The usage statistics of a signed-in visit (nothing while they are off; see usageStats.ts). */
export function reportUsage() {
  const user = state.user;
  if (!LIVE || !user) return;
  void reportVisit(reportCall, user.uid, { language: pageLang(), onboardingCompleted: state.prefs.onboardingCompleted !== false, hasMeetings: state.meetings.length > 0 }).catch(() => {});
}

/** Profile's switch: off tells the server to delete this account's records. */
export async function setUsageStats(on: boolean) {
  if (!on && LIVE && state.user) await reportOff(reportCall);
  setStatsChoice(on);
  if (on) reportUsage();
}

/* ---------- The AI assistant (Insights: AI suggestions) ---------- */

/** Why an assistant request failed: the allowance is used, the email isn't verified, or anything else. */
export class AssistantError extends Error {
  constructor(readonly reason: "quota" | "verify" | "failed") {
    super(reason);
  }
}

/**
 * One question to the app's assistant function, as the app's Insights sends it: app-written text
 * (origin "suggestion"), chat mode, this build's contract. Counts as one AI action. Proposed
 * changes are only counted here: they are confirmed in the assistant.
 */
export async function askAssistant(prompt: string, lang: Lang): Promise<{ reply: string; proposed: number }> {
  if (!LIVE) {
    await new Promise((done) => setTimeout(done, 600));
    return {
      reply:
        lang === "es"
          ? "Tu semana se ve equilibrada. Deja 10 minutos entre las reuniones seguidas del martes y añade un enlace o un lugar a las reuniones que no lo tienen."
          : "Your week looks balanced. Leave 10 minutes between the back-to-back meetings on Tuesday and add a link or a place to the meetings that have none.",
      proposed: 0,
    };
  }
  const r = await loadRemote();
  try {
    const raw = (await r.callFunction(
      "assistant",
      {
        messages: [{ role: "user", content: prompt, origin: "suggestion" }],
        language: lang,
        timezone: deviceZone(),
        nowIso: new Date().toISOString(),
        mode: "chat",
        followUpMeetingId: null,
        contractVersion: 8,
      },
      60_000,
    )) as { reply?: unknown; actions?: unknown };
    return { reply: typeof raw?.reply === "string" ? raw.reply : "", proposed: Array.isArray(raw?.actions) ? raw.actions.length : 0 };
  } catch (err) {
    const e = err as { code?: unknown; details?: { reason?: unknown } };
    const reason = typeof e?.details?.reason === "string" ? e.details.reason : "";
    if (reason === "quota_exceeded" || e?.code === "functions/resource-exhausted") throw new AssistantError("quota");
    if (reason === "unauthenticated" || e?.code === "functions/unauthenticated") throw new AssistantError(state.user?.verified === false ? "verify" : "failed");
    throw new AssistantError("failed");
  }
}

/* ---------- Writing ---------- */

/** localOnly: kept in Meeting Guard AI, never sent on to Google or Outlook (the record keeps its pushPending). */
type Change = { meetings?: Meeting[]; tasks?: Task[]; creates?: string[]; removeTasks?: Task[]; localOnly?: boolean };

const stamp = (previous?: string | null) => nextTimestamp(Date.now(), previous);

const requireUid = () => {
  if (!state.user) throw new Error("Nobody is signed in");
  return state.user.uid;
};

/**
 * Saves records together, then shows them right away (the live listener confirms them).
 * Every meeting written here, deletions included, asks the app to push it (see the top of the file).
 */
async function save(change: Change) {
  const uid = requireUid();
  const creates = new Set(change.creates ?? []);
  if (LIVE) {
    const r = await loadRemote();
    await r.commit([
      ...(change.meetings ?? []).map((m) => ({
        path: `users/${uid}/meetings/${m.id}`,
        mode: creates.has(m.id) ? ("create" as const) : ("set" as const),
        data: { ...meetingToDoc(m), pushPending: change.localOnly ? m.pushPending : true },
        updatedAt: m.updatedAt,
      })),
      ...(change.tasks ?? []).map((t) => ({
        path: `users/${uid}/tasks/${t.id}`,
        mode: creates.has(t.id) ? ("create" as const) : ("set" as const),
        data: { ...taskToDoc(t), pushPending: true },
        updatedAt: t.updatedAt,
      })),
      ...(change.removeTasks ?? []).map((t) => ({ path: `users/${uid}/tasks/${t.id}`, mode: "delete" as const, data: null, updatedAt: stamp(t.updatedAt) })),
    ]);
  } else {
    await new Promise((done) => setTimeout(done, 150));
  }
  const meetings = new Map(allMeetings.map((m) => [m.id, m]));
  // shown at once as waiting for the phone, like the record just written (the preview has no phone)
  for (const m of change.meetings ?? []) meetings.set(m.id, LIVE && !change.localOnly ? { ...m, pushPending: true } : m);
  const tasks = new Map(state.tasks.map((t) => [t.id, t]));
  for (const t of change.tasks ?? []) tasks.set(t.id, LIVE ? { ...t, pushPending: true } : t);
  for (const t of change.removeTasks ?? []) tasks.delete(t.id);
  allMeetings = [...meetings.values()];
  setState({ meetings: allMeetings.filter((m) => m.deletedAt === null), tasks: [...tasks.values()] });
  if (!LIVE) persistDemo();
}

const newId = (kind: "meetings" | "tasks" | "notes") => {
  if (remote && LIVE) return remote.newDocId(requireUid(), kind);
  const c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => c[b % c.length]).join("");
};

function requireMeeting(id: string) {
  const m = allMeetings.find((x) => x.id === id);
  if (!m || m.deletedAt !== null) throw new Error("Meeting not found");
  return m;
}

/** A series whose date moved keeps its weekday or day of the month with it; a start past its end isn't allowed. */
function reconcileSeries(before: Meeting, after: Meeting, patch: MeetingPatch) {
  let result = after;
  if (result.recurrence && patch.recurrence === undefined && result.date !== before.date) {
    const rule = reconcileAnchor(result.recurrence, before.date, result.date);
    if (rule !== result.recurrence) result = applyMeetingPatch(result, { recurrence: rule }, result.updatedAt);
  }
  if (result.recurrence?.until && Date.parse(result.startAt) > Date.parse(result.recurrence.until)) throw new SeriesEndError();
  return result;
}

/** The new start is after the end of the series. */
export class SeriesEndError extends Error {}

/* ---------- Zoom links ---------- */

const zoomCalls = new Map<string, Promise<void>>();

function setZoomFailed(id: string, failed: boolean) {
  const others = state.zoomFailed.filter((x) => x !== id);
  setState({ zoomFailed: failed ? [...others, id] : others });
}

/** The meeting as the live records show it once it passes `test`, or null when that doesn't happen in time. */
function waitForMeeting(id: string, test: (m: Meeting) => boolean, ms: number): Promise<Meeting | null> {
  const find = () => allMeetings.find((m) => m.id === id && test(m)) ?? null;
  const now = find();
  if (now) return Promise.resolve(now);
  return new Promise((resolve) => {
    const finish = (m: Meeting | null) => {
      listeners.delete(check);
      clearTimeout(timer);
      resolve(m);
    };
    const check = () => {
      const m = find();
      if (m) finish(m);
    };
    const timer = setTimeout(() => finish(null), ms);
    listeners.add(check);
  });
}

const ZOOM_LINK_WAIT_MS = 30_000;

/**
 * The server writes the Zoom link after the meeting was already saved for the
 * app to push, so the app may send the invitations before the link exists. As
 * the app does after its own Zoom links, the meeting is saved once more with
 * the link, which asks the app to push it again.
 */
async function pushAgainWithZoomLink(id: string) {
  const settled = (m: Meeting) => m.deletedAt !== null || m.conference?.provider !== "zoom" || !!m.conference.url;
  const m = await waitForMeeting(id, settled, ZOOM_LINK_WAIT_MS);
  if (!m || m.deletedAt !== null || m.conference?.provider !== "zoom" || !m.conference.url) return;
  await save({ meetings: [{ ...m, updatedAt: stamp(m.updatedAt) }] });
}

/**
 * Asks the app's server to create the Zoom meeting of a saved meeting. The
 * server writes the link into the meeting, so it arrives like any other change.
 */
export function createZoomLink(id: string) {
  const running = zoomCalls.get(id);
  if (running) return running;
  const call = loadRemote()
    .then((r) => r.zoomCreate(id))
    .then(
      () => {
        setZoomFailed(id, false);
        void pushAgainWithZoomLink(id).catch(() => {});
      },
      (err: unknown) => {
        setZoomFailed(id, true);
        throw err;
      },
    )
    .finally(() => zoomCalls.delete(id));
  zoomCalls.set(id, call);
  return call;
}

/** A Zoom meeting saved without a link gets one from the server, as in the app. */
function afterZoomSave(saved: Meeting, patch?: MeetingPatch) {
  if (!LIVE || saved.conference?.provider !== "zoom") return;
  if (saved.conference.url === null && state.zoom === true) void createZoomLink(saved.id).catch(() => {});
  // the Zoom meeting follows its title, time and length
  const zoomId = saved.external.zoomMeetingId;
  if (zoomId && patch && (patch.title !== undefined || patch.startAt !== undefined || patch.durationMinutes !== undefined || patch.timezone !== undefined)) {
    void loadRemote()
      .then((r) => r.zoomSync(saved.id))
      .catch(() => {});
  }
}

/* ---------- Meetings ---------- */

/**
 * `id` (the AI chat's fixed id, the same on every device) creates the meeting
 * only once: when it already exists, that meeting is returned as it is.
 */
export async function createMeeting(input: MeetingInput, lang: Lang, opts: { id?: string } = {}) {
  const existing = opts.id ? allMeetings.find((m) => m.id === opts.id) : undefined;
  if (existing) return existing;
  const meeting = buildMeeting(input, { id: opts.id ?? newId("meetings"), userId: requireUid(), now: stamp(), timezone: deviceZone(), language: lang });
  await save({ meetings: [meeting], creates: [meeting.id] });
  afterZoomSave(meeting);
  return meeting;
}

/** Changes a meeting or a whole series, and any linked tasks moved with it. */
export async function updateMeeting(id: string, patch: MeetingPatch, linkedTasks: Task[] = []) {
  const current = requireMeeting(id);
  const next = reconcileSeries(current, applyMeetingPatch(current, patch, stamp(current.updatedAt)), patch);
  await save({ meetings: [next], tasks: linkedTasks });
  afterZoomSave(next, patch);
  return next;
}

/** Deletes a meeting or a whole series. Linked tasks stay, as in the app. */
export async function removeMeeting(id: string) {
  const current = requireMeeting(id);
  await save({ meetings: [tombstoneMeeting(current, stamp(current.updatedAt))] });
  // its Zoom meeting goes too
  const zoomId = current.external.zoomMeetingId;
  if (LIVE && zoomId) {
    void loadRemote()
      .then((r) => r.zoomDelete(zoomId))
      .catch(() => {});
  }
}

async function writeOverride(id: string, key: string, compute: (m: Meeting) => RecurrenceOverride, linkedTasks: Task[] = []) {
  const current = requireMeeting(id);
  const overrides = withOverride(current.recurrenceOverrides, key, compute(current));
  await save({ meetings: [applyMeetingPatch(current, { recurrenceOverrides: overrides }, stamp(current.updatedAt))], tasks: linkedTasks });
}

/** Changes one date of a series. */
export function updateOccurrence(id: string, key: string, patch: { startAt?: string; durationMinutes?: number; title?: string }, linkedTasks: Task[] = []) {
  return writeOverride(
    id,
    key,
    (m) => {
      const existing = m.recurrenceOverrides?.[key];
      const base = existing?.status === "modified" ? existing : null;
      return { status: "modified", startAt: patch.startAt ?? base?.startAt ?? null, durationMinutes: patch.durationMinutes ?? base?.durationMinutes ?? null, title: patch.title ?? base?.title ?? null };
    },
    linkedTasks,
  );
}

/**
 * "End meeting now", as the app's endNowWrite: the running meeting (or this date of a series) is
 * shortened so it ends now, in whole minutes, at least one. Local only: the calendars keep the
 * planned end, so the guests never get an updated invitation for a meeting that is over.
 */
export async function endMeetingNow(id: string, key: string | null, durationMinutes: number) {
  const current = requireMeeting(id);
  if (current.recurrence && key) {
    const existing = current.recurrenceOverrides?.[key];
    const base = existing?.status === "modified" ? existing : null;
    const overrides = withOverride(current.recurrenceOverrides, key, { status: "modified", startAt: base?.startAt ?? null, durationMinutes, title: base?.title ?? null });
    await save({ meetings: [applyMeetingPatch(current, { recurrenceOverrides: overrides }, stamp(current.updatedAt))], localOnly: true });
    return;
  }
  await save({ meetings: [applyMeetingPatch(current, { durationMinutes }, stamp(current.updatedAt))], localOnly: true });
}

/* ---------- Guest replies (the app's M14 reply link) ---------- */

/** A guest's answer through the reply link (users/{uid}/guestResponses, written by the server). */
export type GuestAnswer = {
  id: string;
  meetingId: string;
  kind: "accepted" | "declined" | "proposed";
  guestName: string | null;
  guestEmail: string | null;
  proposedStartAt: string | null;
  message: string | null;
  meetingStartAtSeen: string;
  state: "new" | "seen" | "approved" | "declined" | "superseded";
  updatedAt: string;
};

const KINDS = ["accepted", "declined", "proposed"] as const;
const STATES = ["new", "seen", "approved", "declined", "superseded"] as const;

function toGuestAnswer(id: string, d: Record<string, unknown>): GuestAnswer | null {
  const s = (v: unknown) => (typeof v === "string" ? v : null);
  const kind = KINDS.find((k) => k === d.kind);
  const st = STATES.find((k) => k === d.state);
  if (!kind || !st || typeof d.meetingId !== "string") return null;
  return { id, meetingId: d.meetingId, kind, state: st, guestName: s(d.guestName), guestEmail: s(d.guestEmail), proposedStartAt: s(d.proposedStartAt), message: s(d.message), meetingStartAtSeen: s(d.meetingStartAtSeen) ?? "", updatedAt: s(d.updatedAt) ?? "" };
}

/** The answers to one meeting, newest first, live. Returns the stop function. */
export function listenGuestAnswers(meetingId: string, on: (answers: GuestAnswer[]) => void): () => void {
  const uid = state.user?.uid;
  if (!LIVE || !uid) {
    on([]);
    return () => {};
  }
  let stop: (() => void) | null = null;
  let gone = false;
  void loadRemote().then((r) => {
    if (gone) return;
    stop = r.listenGuestResponses(
      uid,
      meetingId,
      (docs) =>
        on(
          docs
            .map((d) => toGuestAnswer(d.id, d.data))
            .filter((x): x is GuestAnswer => x !== null)
            .sort((x, y) => (x.updatedAt < y.updatedAt ? 1 : -1)),
        ),
      () => on([]),
    );
  });
  return () => {
    gone = true;
    stop?.();
  };
}

/** The owner's decision on an answer (the only fields the owner may change). */
export async function decideGuestAnswer(answerId: string, decision: "seen" | "approved" | "declined" | "superseded") {
  const uid = requireUid();
  if (!LIVE) return;
  const r = await loadRemote();
  const at = new Date().toISOString();
  await r.updateFields(`users/${uid}/guestResponses/${answerId}`, { state: decision, decidedAt: decision === "seen" ? null : at, updatedAt: at });
}

/** The guest page; frozen into every invitation sent. */
export const GUEST_PAGE_URL = "https://meetingguard-ai-app.web.app/g";
const GUEST_LINK_LINE = /\n*[^\n]*https:\/\/meetingguard-ai-app\.web\.app\/g#t=[A-Za-z0-9_-]{43}[^\n]*/;
export const hasGuestLink = (description: string) => GUEST_LINK_LINE.test(description);
/** The description with the reply line at the end (one line, replaced when present). */
export function withGuestLink(description: string, label: string, url: string) {
  const base = description.replace(GUEST_LINK_LINE, "").trimEnd();
  const line = `${label}: ${url}`;
  return base.length > 0 ? `${base}\n\n${line}` : line;
}
export const withoutGuestLink = (description: string) => description.replace(GUEST_LINK_LINE, "").trimEnd();

/** The meeting's reply link (one per meeting; asking again gives the same one). */
export async function guestLinkUrl(meetingId: string, lang: Lang): Promise<string> {
  let token: string;
  if (!LIVE) token = "previewPreviewPreviewPreviewPreviewPreview1";
  else {
    const r = await loadRemote();
    const raw = (await r.callFunction("guestLinkCreate", { meetingId }, 8_000)) as { token?: unknown };
    if (typeof raw?.token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(raw.token)) throw new Error("No reply link");
    token = raw.token;
  }
  return `${GUEST_PAGE_URL}#t=${token}&l=${lang}`;
}

/** Turns the reply link off for every guest. */
export async function revokeGuestLink(meetingId: string) {
  if (!LIVE) return;
  const r = await loadRemote();
  await r.callFunction("guestLinkRevoke", { meetingId }, 8_000);
}

/** Removes one date of a series. */
export const cancelOccurrence = (id: string, key: string) => writeOverride(id, key, () => ({ status: "cancelled", startAt: null, durationMinutes: null, title: null }));

/**
 * "This and following": the series ends before this date, and a new series
 * with the change starts on it. External links stay with the old series, so
 * the new one is added to synced calendars as a new event. Both are saved
 * together. From the first date, it is the whole series.
 */
export async function editFollowing(id: string, key: string, patch: MeetingPatch, linkedTasks: Task[] = []) {
  const current = requireMeeting(id);
  const split = splitRecurrenceAt(current, key);
  if (!split) throw new Error("Not a date of this series");
  if (split === "series_edit") return { master: await updateMeeting(id, patch, linkedTasks), created: null };
  const master = applyMeetingPatch(current, { recurrence: split.masterRule, recurrenceOverrides: split.masterOverrides }, stamp(current.updatedAt));
  const serverZoomLink = current.conference?.provider === "zoom" && !!current.external.zoomMeetingId;
  const now = stamp();
  const built = buildMeeting(
    {
      title: current.title,
      startAt: split.tailStartAt,
      source: current.source === "google" ? "manual" : current.source,
      description: current.description,
      durationMinutes: current.durationMinutes,
      timezone: current.timezone,
      allDay: current.allDay,
      location: current.location,
      conference: current.conference && serverZoomLink ? { ...current.conference, url: null, password: null } : current.conference,
      participants: current.participants,
      confidence: current.confidence,
      language: current.language,
      preparationTips: current.preparationTips,
      customAlertTimes: current.customAlertTimes,
      alertIntensity: current.alertIntensity,
      notes: current.notes,
      status: current.status,
      recurrence: split.tailRule,
      recurrenceOverrides: split.tailOverrides,
    },
    { id: newId("meetings"), userId: current.userId, now, timezone: current.timezone, language: current.language },
  );
  const tail = Object.keys(patch).length ? reconcileSeries(built, applyMeetingPatch(built, patch, now), patch) : built;
  await save({ meetings: [master, tail], creates: [tail.id], tasks: linkedTasks });
  afterZoomSave(tail);
  return { master, created: tail };
}

/** Removes this date and every later one. From the first date, it is the whole series (then false: nothing is left). */
export async function deleteFollowing(id: string, key: string) {
  const current = requireMeeting(id);
  const split = splitRecurrenceAt(current, key);
  if (!split) throw new Error("Not a date of this series");
  if (split === "series_edit") {
    await removeMeeting(id);
    return false;
  }
  await save({ meetings: [applyMeetingPatch(current, { recurrence: split.masterRule, recurrenceOverrides: split.masterOverrides }, stamp(current.updatedAt))] });
  return true;
}

/* ---------- Tasks ---------- */

/** `id` and `source` come from the AI chat (its fixed id creates the task only once). */
export async function createTask(input: TaskInput, opts: { id?: string; source?: string } = {}) {
  const existing = opts.id ? state.tasks.find((t) => t.id === opts.id) : undefined;
  if (existing) return existing;
  const built = buildTask(input, { id: opts.id ?? newId("tasks"), userId: requireUid(), now: stamp(), timezone: deviceZone() });
  const task = opts.source ? { ...built, source: opts.source } : built;
  await save({ tasks: [task], creates: [task.id] });
  return task;
}

function requireTask(id: string) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) throw new Error("Task not found");
  return t;
}

export async function updateTask(id: string, patch: TaskPatch) {
  const current = requireTask(id);
  const next = applyTaskPatch(current, patch, stamp(current.updatedAt));
  await save({ tasks: [next] });
  return next;
}

/**
 * Marks a task done or not done. The save takes a moment (it goes to the
 * server and back), so the task is listed in `savingTasks` until it ends:
 * every screen that shows the task shows it saving, Undo included.
 */
export async function setTaskDone(id: string, done: boolean) {
  setState({ savingTasks: [...state.savingTasks, id] });
  try {
    await updateTask(id, { status: done ? "done" : "open" });
  } finally {
    const i = state.savingTasks.indexOf(id);
    if (i >= 0) setState({ savingTasks: state.savingTasks.filter((_, j) => j !== i) });
  }
}

/** A linked task moved by the same amount as its meeting (not saved yet). */
export function shiftedTask(t: Task, ms: number, days: number): Task {
  const now = stamp(t.updatedAt);
  if (!t.dueDate) return t;
  if (!t.dueTime) return applyTaskPatch(t, { dueDate: addDays(t.dueDate, days) }, now);
  const due = new Date(fromZoned(t.dueDate, t.dueTime, t.timezone).getTime() + ms);
  return applyTaskPatch(t, { dueDate: dayKey(due, t.timezone), dueTime: timeKey(due, t.timezone) }, now);
}

export async function deleteTask(id: string) {
  await save({ removeTasks: [requireTask(id)] });
}

/** Undo for a deleted task: the same task, back. */
export async function restoreTask(t: Task) {
  await save({ tasks: [{ ...t, updatedAt: stamp(t.updatedAt) }], creates: [t.id] });
}

/* ---------- Notes (the app's Notes screen) ---------- */

function setNotes(notes: Note[]) {
  setState({ notes });
  if (!LIVE) persistDemo();
}

/** `id` comes from the AI chat (its fixed id creates the note only once). */
export async function createNote(input: NoteInput, opts: { id?: string } = {}) {
  const uid = requireUid();
  const existing = opts.id ? state.notes.find((n) => n.id === opts.id) : undefined;
  if (existing) return existing;
  const note = buildNote(input, { id: opts.id ?? newId("notes"), userId: uid, now: stamp() });
  if (LIVE) {
    const r = await loadRemote();
    await r.commit([{ path: `users/${uid}/notes/${note.id}`, mode: "create", data: noteToDoc(note), updatedAt: note.updatedAt }]);
  }
  setNotes([...state.notes.filter((n) => n.id !== note.id), note]);
  return note;
}

/** Only the changed fields are saved, as in the app: another field changed at the same moment on another device stays. */
export async function updateNote(id: string, patch: NotePatch) {
  const uid = requireUid();
  const current = state.notes.find((n) => n.id === id);
  if (!current) throw new Error("Note not found");
  const clean: NotePatch = { ...patch, ...(patch.title !== undefined ? { title: patch.title.trim() } : {}) };
  const updatedAt = stamp(current.updatedAt);
  if (LIVE) {
    const r = await loadRemote();
    await r.updateFields(`users/${uid}/notes/${id}`, { ...clean, updatedAt });
  }
  setNotes(state.notes.map((n) => (n.id === id ? { ...n, ...clean, updatedAt } : n)));
}

/** Notes are deleted for good on every device, as in the app. */
export async function deleteNote(id: string) {
  const uid = requireUid();
  const current = state.notes.find((n) => n.id === id);
  if (!current) return;
  if (LIVE) {
    const r = await loadRemote();
    await r.commit([{ path: `users/${uid}/notes/${id}`, mode: "delete", data: null, updatedAt: stamp(current.updatedAt) }]);
  }
  setNotes(state.notes.filter((n) => n.id !== id));
}

/** Undo for a deleted note: the same note, back. */
export async function restoreNote(n: Note) {
  const uid = requireUid();
  const note = { ...n, updatedAt: stamp(n.updatedAt) };
  if (LIVE) {
    const r = await loadRemote();
    await r.commit([{ path: `users/${uid}/notes/${n.id}`, mode: "create", data: noteToDoc(note), updatedAt: note.updatedAt }]);
  }
  setNotes([...state.notes.filter((x) => x.id !== n.id), note]);
}

/* ---------- Guest invitations (Dusko's M15 links open here) ---------- */

export type Invite = {
  token: string;
  organizer: string;
  title: string;
  start: string;
  end: string;
  timeZone: string;
  location: string;
  videoUrl: string;
  /** The guest's earlier answer, if any. */
  answer: InviteAnswer | null;
};

const INVITE_KEY = "mg-invite-demo";

/**
 * The invitation behind a link, or null when the link is unknown or expired.
 * TODO(M15): read the invitation through the guest-link function; until it
 * exists a live site treats every link as unknown, and the preview shows a sample.
 */
export async function getInvite(token: string, lang: Lang): Promise<Invite | null | "expired"> {
  await new Promise((done) => setTimeout(done, 400));
  if (!token || LIVE) return null;
  if (token === "expired") return "expired";
  const zone = deviceZone();
  const day = addDays(dayKey(new Date(), zone), 2);
  const start = fromZoned(day, "10:00", zone);
  let answer: InviteAnswer | null = null;
  try {
    answer = JSON.parse(localStorage.getItem(`${INVITE_KEY}:${token}`) ?? "null");
  } catch {}
  return {
    token,
    organizer: "Alex Morgan",
    title: lang === "es" ? "Revisión del plan del cuarto trimestre" : "Q4 plan review",
    start: start.toISOString(),
    end: new Date(start.getTime() + 45 * 60_000).toISOString(),
    timeZone: zone,
    location: "",
    videoUrl: "https://meet.google.com/abc-defg-hij",
    answer,
  };
}

/** TODO(M15): send the answer through the guest-link function; the organizer is notified in the app. */
export async function answerInvite(token: string, answer: InviteAnswer) {
  await new Promise((done) => setTimeout(done, 600));
  localStorage.setItem(`${INVITE_KEY}:${token}`, JSON.stringify(answer));
}

/* ---------- The preview (a build without a Firebase config) ---------- */

type DemoData = { user: User | null; entitlement: Entitlement; meetings: Meeting[]; tasks: Task[]; notes?: Note[]; prefs?: Preferences };

function persistDemo() {
  try {
    const data: DemoData = { user: state.user, entitlement: state.entitlement, meetings: allMeetings, tasks: state.tasks, notes: state.notes, prefs: state.prefs };
    localStorage.setItem(DEMO_KEY, JSON.stringify(data));
  } catch {}
}

function loadDemo(): DemoData | null {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    return raw ? (JSON.parse(raw) as DemoData) : null;
  } catch {
    return null;
  }
}

function setDemo(data: Partial<DemoData>) {
  if (data.meetings) allMeetings = data.meetings;
  setState({ ...data, meetings: allMeetings.filter((m) => m.deletedAt === null) });
  persistDemo();
}

function startDemo() {
  const data = loadDemo();
  if (data) allMeetings = data.meetings;
  const prefs = data?.prefs ? { ...DEFAULT_PREFERENCES, ...data.prefs } : DEFAULT_PREFERENCES;
  setClock(prefs.use24HourClock);
  state = { ...state, ready: true, user: data?.user ?? null, entitlement: data?.entitlement ?? FREE, tasks: data?.tasks ?? [], notes: data?.notes ?? [], notesReady: true, prefs, meetings: allMeetings.filter((m) => m.deletedAt === null) };
  window.addEventListener("storage", (e) => {
    if (e.key !== DEMO_KEY) return;
    const next = loadDemo();
    if (next) setDemo(next);
  });
}

function demoSignIn(user: User, lang: Lang, fresh = false) {
  // the preview account keeps its records between visits; a new one gets the sample agenda (a sign-up starts empty, with the first steps)
  const data = loadDemo();
  if (fresh) setDemo({ meetings: [], tasks: [], notes: [], user, entitlement: FREE, prefs: { ...DEFAULT_PREFERENCES, language: lang, onboardingCompleted: false } });
  else if (data && data.meetings.length && data.meetings[0].userId === user.uid) setDemo({ ...data, user });
  else setDemo({ ...sample(user.uid, lang, Date.now()), user, entitlement: FREE });
}

/** Preview only: try the agenda on each plan. On the live site the plan comes from the store purchase. */
export function setDemoPlan(plan: Plan) {
  setDemo({ entitlement: plan === "free" ? FREE : { plan, status: "active", expiresAt: new Date(Date.now() + 24 * 86_400_000).toISOString(), source: "revenuecat", updatedAt: new Date().toISOString() } });
}

/** Preview only: put the sample agenda back. */
export function resetDemo(lang: Lang) {
  if (state.user) setDemo(sample(state.user.uid, lang, Date.now()));
}

const SAMPLE = {
  en: {
    investor: "Investor call",
    lunch: "Lunch with Ana",
    cafe: "Cafe Central",
    design: "Design review with Marketing",
    standup: "Team standup",
    client: "Client sync with Northwind",
    dentist: "Dentist",
    dentistPlace: "Calle Mayor 12",
    oneOnOne: "1:1 with Carlos",
    offsite: "Planning day",
    deck: "Send the deck to Ana",
    deckNotes: "The version with the Q3 numbers.",
    flights: "Book flights to Madrid",
    q4: "Review the Q4 plan",
    carlos: "Reply to Carlos about the budget",
    invoice: "Pay the design studio invoice",
    agenda: "Prepare the standup agenda",
  },
  es: {
    investor: "Llamada con inversores",
    lunch: "Comida con Ana",
    cafe: "Café Central",
    design: "Revisión de diseño con Marketing",
    standup: "Reunión diaria del equipo",
    client: "Seguimiento con Northwind",
    dentist: "Dentista",
    dentistPlace: "Calle Mayor 12",
    oneOnOne: "Uno a uno con Carlos",
    offsite: "Día de planificación",
    deck: "Enviar la presentación a Ana",
    deckNotes: "La versión con las cifras del tercer trimestre.",
    flights: "Reservar vuelos a Madrid",
    q4: "Revisar el plan del cuarto trimestre",
    carlos: "Responder a Carlos sobre el presupuesto",
    invoice: "Pagar la factura del estudio de diseño",
    agenda: "Preparar el orden del día",
  },
};

/** Sample meetings and tasks around today, in the visitor's language. */
function sample(uid: string, lang: Lang, nowMs: number): Pick<DemoData, "meetings" | "tasks"> {
  const s = SAMPLE[lang];
  const zone = deviceZone();
  const now = new Date(nowMs).toISOString();
  const today = dayKey(new Date(nowMs), zone);
  const monday = weekStart(today);
  const at = (day: string, time: string) => fromZoned(day, time, zone).toISOString();
  const video = (provider: "zoom" | "teams" | "google_meet", url: string, password: string | null = null) => ({ provider, url, password });
  const place = (address: string) => ({ type: "physical" as const, address, virtualUrl: null });
  const ana = { email: "ana.garcia@northwind.co", name: "Ana García", status: null };
  const meeting = (id: string, input: MeetingInput, external: Meeting["external"] = {}) => {
    const m = buildMeeting(input, { id, userId: uid, now, timezone: zone, language: lang });
    return { ...m, external: { ...m.external, ...external } };
  };
  const google = (id: string) => ({ googleEventId: id });
  const meetings: Meeting[] = [
    meeting("m-investor", { title: s.investor, startAt: at(today, "10:00"), durationMinutes: 45, conference: video("zoom", "https://us05web.zoom.us/j/84629371054", "PG9j5u"), participants: [ana], source: "ai_chat" }),
    meeting("m-lunch", { title: s.lunch, startAt: at(today, "12:30"), location: place(s.cafe), participants: [ana], source: "whatsapp" }),
    meeting("m-design", { title: s.design, startAt: at(today, "16:00"), conference: video("google_meet", "https://meet.google.com/xvd-pqra-kmt"), source: "google" }, google("design")),
    meeting(
      "m-standup",
      {
        title: s.standup,
        startAt: at(monday, "09:00"),
        durationMinutes: 15,
        conference: video("google_meet", "https://meet.google.com/qwe-rtyu-iop"),
        source: "google",
        recurrence: { freq: "weekly", interval: 1, byWeekday: ["MO", "TU", "WE", "TH", "FR"], byMonthDay: null, until: null, count: null },
        recurrenceOverrides: { [addDays(monday, 2)]: { status: "cancelled", startAt: null, durationMinutes: null, title: null } },
      },
      google("standup"),
    ),
    meeting("m-client", { title: s.client, startAt: at(addDays(today, 1), "11:00"), durationMinutes: 30, conference: video("teams", "https://teams.microsoft.com/l/meetup-join/preview"), participants: [{ email: "liam.chen@northwind.co", name: "Liam Chen", status: null }], source: "manual" }),
    meeting("m-1on1", { title: s.oneOnOne, startAt: at(addDays(monday, 3), "15:00"), durationMinutes: 30, participants: [{ email: "carlos.ruiz@meetingguard.ai", name: "Carlos Ruiz", status: null }], source: "ai_chat", recurrence: { freq: "weekly", interval: 1, byWeekday: ["TH"], byMonthDay: null, until: null, count: null } }),
    meeting("m-dentist", { title: s.dentist, startAt: at(addDays(today, 3), "18:00"), durationMinutes: 45, location: place(s.dentistPlace), customAlertTimes: [60, 15], alertIntensity: "medium", source: "manual" }),
    meeting("m-offsite", { title: s.offsite, startAt: at(addDays(today, 8), "00:00"), durationMinutes: 1440, allDay: true, source: "google" }, google("offsite")),
  ];
  const task = (id: string, input: TaskInput) => buildTask(input, { id, userId: uid, now, timezone: zone });
  const invoice = task("t-invoice", { title: s.invoice, dueDate: addDays(today, -2) });
  const tasks: Task[] = [
    task("t-deck", { title: s.deck, description: s.deckNotes, dueDate: today, dueTime: "09:30", reminderMinutesBefore: 15, meetingId: "m-investor" }),
    task("t-carlos", { title: s.carlos, dueDate: addDays(today, -1), dueTime: "17:00", reminderMinutesBefore: 0 }),
    task("t-flights", { title: s.flights, dueDate: addDays(today, 2) }),
    task("t-q4", { title: s.q4, dueDate: addDays(today, 6), dueTime: "12:00", reminderMinutesBefore: 60, meetingId: "m-design" }),
    task("t-agenda", { title: s.agenda }),
    { ...invoice, status: "done", completedAt: new Date(nowMs - 86_400_000).toISOString() },
  ];
  return { meetings, tasks };
}
