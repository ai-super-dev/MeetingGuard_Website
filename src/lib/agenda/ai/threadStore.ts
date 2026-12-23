/**
 * The AI chat thread, stored in this browser per account and read from / written to the shared
 * document users/{uid}/assistant/thread (ported from the app's src/services/ai/threadStore.ts and
 * the done-result schema of executedStore.ts, v2).
 *
 * - Stored JSON is validated on load; invalid messages and actions are dropped one by one, and an
 *   unreadable document starts an empty thread.
 * - Previews are never stored (recomputed); errors in results are stored as { code, message }.
 * - The document has the same shape as the phone's (firestore.rules isValidAssistantThread):
 *   v, messages, actions, usage, followUpsRequested, updatedAt. Nothing else, no undefined value.
 */
import { z } from "zod";

import { AI_ACTION_TYPES, START_REQUEST_MAX_CHARS, aiActionSchema, assistantUsageSchema } from "./contract";
import { createEmptyThread, reviveThread } from "./conversation";
import { APP_ERROR_CODES, AppError } from "./errors";
import type { ActionResult, ChatMessage, ProposedActionState, ThreadState } from "./types";

const STORAGE_VERSION = 1;

/** Async key-value storage (the browser's localStorage behind it). */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** localStorage as KeyValueStorage; quietly does nothing where storage is blocked. */
export const browserStorage: KeyValueStorage = {
  async getItem(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // storage full or blocked: the server copy still has the thread
    }
  },
  async removeItem(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // nothing to remove
    }
  },
};

/** The browser keys of one account: mg:{uid}:assistant.thread (and .sync, .executed). */
export const userKey = (uid: string, name: string) => `mg:${uid}:assistant.${name}`;

export const doneResultSchema = z.object({
  status: z.literal("done"),
  actionId: z.string(),
  type: z.enum(AI_ACTION_TYPES),
  meetingIds: z.array(z.string()),
  duplicate: z.boolean(),
  delivery: z.enum(["google_invite", "mail_composer", "system_share"]).optional(),
  meetLinkCreated: z.boolean().optional(),
  skippedMeetingIds: z.array(z.string()).optional(),
  meetLinkError: z.enum(APP_ERROR_CODES).nullable().optional(),
  meetLinkPending: z.boolean().optional(),
  recipients: z.array(z.string()).optional(),
  noteIds: z.array(z.string()).optional(),
  noteUndone: z.boolean().optional(),
});

const storedMessageSchema = z.object({
  id: z.string().min(1).max(128),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  createdAt: z.string(),
  actionIds: z.array(z.string()),
  suggestions: z.array(z.string()),
  delivery: z.enum(["sending", "failed"]).optional(),
  followUpMeetingId: z.string().nullable().optional(),
  startRequest: z.string().min(1).max(START_REQUEST_MAX_CHARS).optional().catch(undefined),
});

const storedFailedSchema = z.object({
  status: z.literal("failed"),
  actionId: z.string(),
  type: z.enum(AI_ACTION_TYPES),
  error: z.object({ code: z.enum(APP_ERROR_CODES), message: z.string() }),
});

const storedActionSchema = z.object({
  action: aiActionSchema,
  status: z.enum(["proposed", "executing", "done", "failed", "rejected"]),
  result: z.union([doneResultSchema, storedFailedSchema]).nullable(),
});

const storedThreadSchema = z.object({
  v: z.literal(STORAGE_VERSION),
  messages: z.array(z.unknown()),
  actions: z.record(z.string(), z.unknown()),
  usage: assistantUsageSchema.nullable().catch(null),
  followUpsRequested: z.array(z.string()).catch([]),
});

type StoredAction = z.infer<typeof storedActionSchema>;

function serializeResult(result: ActionResult | null): StoredAction["result"] {
  if (!result) return null;
  if (result.status === "done") return result;
  return { status: "failed", actionId: result.actionId, type: result.type, error: { code: result.error.code, message: result.error.message } };
}

function reviveResult(result: StoredAction["result"]): ActionResult | null {
  if (!result) return null;
  if (result.status === "done") return result;
  return { ...result, error: new AppError(result.error.code, result.error.message) };
}

export function serializeThread(thread: ThreadState): string {
  const actions: Record<string, StoredAction> = {};
  for (const [id, state] of Object.entries(thread.actions)) actions[id] = { action: state.action, status: state.status, result: serializeResult(state.result) };
  return JSON.stringify({ v: STORAGE_VERSION, messages: thread.messages, actions, usage: thread.usage, followUpsRequested: thread.followUpsRequested });
}

/** Stored JSON as a thread; an empty thread for missing or unreadable data. */
export function deserializeThread(raw: string | null): ThreadState {
  if (!raw) return createEmptyThread();
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return createEmptyThread();
  }
  return threadFromStored(json) ?? createEmptyThread();
}

/**
 * The shared document of a thread: the stored shape plus `updatedAt`. Messages carry only the
 * stored fields, and no value is undefined (Firestore refuses those).
 */
export function toThreadDocument(thread: ThreadState, updatedAt: string): Record<string, unknown> {
  const stored = JSON.parse(serializeThread(thread)) as Record<string, unknown>;
  const messages: unknown[] = [];
  for (const message of thread.messages) {
    const parsed = storedMessageSchema.safeParse(message);
    if (parsed.success) messages.push(parsed.data);
  }
  return JSON.parse(JSON.stringify({ ...stored, messages, updatedAt })) as Record<string, unknown>;
}

/** The shared document as a thread; null when its format is unknown (it is then never overwritten). */
export function parseThreadDocument(data: unknown): ThreadState | null {
  return threadFromStored(data);
}

function threadFromStored(json: unknown): ThreadState | null {
  const parsed = storedThreadSchema.safeParse(json);
  if (!parsed.success) return null;
  const messages: ChatMessage[] = [];
  for (const item of parsed.data.messages) {
    const message = storedMessageSchema.safeParse(item);
    if (message.success) messages.push(message.data);
  }
  const actions: Record<string, ProposedActionState> = {};
  for (const [id, item] of Object.entries(parsed.data.actions)) {
    const action = storedActionSchema.safeParse(item);
    if (action.success && action.data.action.id === id) {
      actions[id] = { action: action.data.action, status: action.data.status, preview: null, result: reviveResult(action.data.result) };
    }
  }
  // messages may only point at actions that survived
  const cleaned = messages.map((m) => ({ ...m, actionIds: m.actionIds.filter((id) => id in actions) }));
  return reviveThread({ messages: cleaned, actions, usage: parsed.data.usage, followUpsRequested: parsed.data.followUpsRequested });
}

export interface ThreadStore {
  load(uid: string): Promise<ThreadState>;
  save(uid: string, thread: ThreadState): Promise<void>;
  clear(uid: string): Promise<void>;
}

export function createThreadStore(storage: KeyValueStorage): ThreadStore {
  const key = (uid: string) => userKey(uid, "thread");
  return {
    async load(uid) {
      return deserializeThread(await storage.getItem(key(uid)));
    },
    async save(uid, thread) {
      await storage.setItem(key(uid), serializeThread(thread));
    },
    async clear(uid) {
      await storage.removeItem(key(uid));
    },
  };
}
