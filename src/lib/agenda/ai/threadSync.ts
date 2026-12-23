/**
 * Ported from the app (src/services/ai/threadSync.ts, v2): keeps the chat thread in step with
 * users/{uid}/assistant/thread, so the phone and the website show the same conversation. The
 * browser's storage is the local copy; this module adds the server. Website additions: a live
 * listener shows changes from the phone at once ('local' merge, never a write), and the page
 * coming back into view syncs (the app's foreground).
 *
 * - The controller reports every persisted change (noteChange). The ids it changed are pending
 *   (kept in AsyncStorage next to the thread, so they survive a restart) until a write takes them.
 * - Every sync is one Firestore transaction: read the server copy, merge with the pending changes
 *   (threadMerge.ts, 'save'), write when something is pending, then show the server copy plus
 *   what is still pending ('local'). Without pending changes the transaction only reads (pull).
 * - Writes wait THREAD_SYNC_DEBOUNCE_MS after the last change; a failed sync is retried with a
 *   growing delay and when the app comes back to the foreground. Nothing blocks the screen.
 * - A server document in an unknown format is never overwritten (logged, not merged).
 * - bind() moves to another user (or none): timers stop and a sync of the previous user neither
 *   writes nor changes the screen any more.
 * - The first sync of a device uploads everything it has (union with the server copy).
 * - Logs carry codes and counts only, never message content.
 */
import { z } from 'zod';

import type { ThreadEvent } from './conversation';
import { toAppError } from './errors';
import { heldBackIds, mergeThreads, type PendingChanges } from './threadMerge';
import { parseThreadDocument, toThreadDocument, userKey, type KeyValueStorage } from './threadStore';
import type { ThreadState } from './types';

/** Codes and counts only, never message content. */
const log = { warn: (message: string, data?: unknown) => console.warn(`[ai.threadSync] ${message}`, data ?? '') };

export const THREAD_SYNC_DEBOUNCE_MS = 3_000;
export const THREAD_SYNC_RETRY_MIN_MS = 30_000;
export const THREAD_SYNC_RETRY_MAX_MS = 10 * 60_000;

export type ThreadDocData = Record<string, unknown>;

export interface ThreadRemote {
  /**
   * One transaction on users/{uid}/assistant/thread: `decide(current)` (current = null when the
   * document does not exist) returns the document to write, or null to write nothing. It may run
   * more than once on contention.
   */
  transact(uid: string, decide: (current: ThreadDocData | null) => ThreadDocData | null): Promise<{ current: ThreadDocData | null; written: ThreadDocData | null }>;
  /** Website: calls `on` with the document (null when there is none) whenever it changes. */
  listen?(uid: string, on: (current: ThreadDocData | null, fromCache: boolean) => void): () => void;
}

export interface ThreadSyncHost {
  /** The thread on screen; null when it is not loaded or belongs to another user. */
  getThread(): ThreadState | null;
  /** Shows the merged thread (stored locally, never reported back as a change). */
  replace(thread: ThreadState): void;
}

export interface ThreadSync {
  bind(uid: string | null, host: ThreadSyncHost | null): Promise<void>;
  noteChange(previous: ThreadState, next: ThreadState, event: ThreadEvent['type']): void;
  syncNow(): Promise<void>;
  forget(uid: string): Promise<void>;
}

export interface ThreadSyncDeps {
  /** null = switched off or Firebase not configured: every call is a no-op. */
  remote: ThreadRemote | null;
  storage: KeyValueStorage;
  now?: () => Date;
  debounceMs?: number;
  retryMinMs?: number;
  retryMaxMs?: number;
  /** Calls the listener when the page comes back into view. */
  foreground?: { subscribe(listener: () => void): () => void };
}

const metaSchema = z.object({
  v: z.literal(1),
  synced: z.boolean(),
  reset: z.boolean(),
  usage: z.boolean(),
  messageIds: z.array(z.string()).max(500),
  actionIds: z.array(z.string()).max(1000),
});

export function threadSyncMetaKey(uid: string): string {
  return userKey(uid, 'thread.sync');
}

export function createThreadSync(deps: ThreadSyncDeps): ThreadSync {
  const now = deps.now ?? (() => new Date());
  const debounceMs = deps.debounceMs ?? THREAD_SYNC_DEBOUNCE_MS;
  const retryMinMs = deps.retryMinMs ?? THREAD_SYNC_RETRY_MIN_MS;
  const retryMaxMs = deps.retryMaxMs ?? THREAD_SYNC_RETRY_MAX_MS;

  let uid: string | null = null;
  let host: ThreadSyncHost | null = null;
  let generation = 0;
  let synced = false;
  /** Change counter: an entry changed again during a write stays pending. 0 = not pending. */
  let seq = 0;
  let reset = 0;
  let usage = 0;
  let followUps = 0;
  const messages = new Map<string, number>();
  const actions = new Map<string, number>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let retryDelay = retryMinMs;
  let chain: Promise<void> = Promise.resolve();
  let metaChain: Promise<void> = Promise.resolve();
  let stopListening: (() => void) | null = null;

  function hasPending(): boolean {
    return !synced || reset > 0 || usage > 0 || followUps > 0 || messages.size > 0 || actions.size > 0;
  }

  function pendingChanges(): PendingChanges {
    return {
      all: !synced,
      reset: reset > 0,
      usage: usage > 0,
      messageIds: new Set(messages.keys()),
      actionIds: new Set(actions.keys()),
    };
  }

  function clearTimer(): void {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  function schedule(ms: number): void {
    if (!deps.remote || !uid) return;
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      void syncNow();
    }, ms);
  }

  function persistMeta(): void {
    const forUid = uid;
    if (!forUid || !deps.remote) return;
    const meta = {
      v: 1,
      synced,
      reset: reset > 0,
      usage: usage > 0 || followUps > 0,
      messageIds: [...messages.keys()],
      actionIds: [...actions.keys()],
    };
    metaChain = metaChain
      .then(() => deps.storage.setItem(threadSyncMetaKey(forUid), JSON.stringify(meta)))
      .catch((error: unknown) => log.warn('could not store the chat sync state', { code: toAppError(error).code }));
  }

  async function bind(nextUid: string | null, nextHost: ThreadSyncHost | null): Promise<void> {
    generation += 1;
    const gen = generation;
    clearTimer();
    stopListening?.();
    stopListening = null;
    uid = nextUid;
    host = nextHost;
    synced = false;
    seq = 0;
    reset = 0;
    usage = 0;
    followUps = 0;
    messages.clear();
    actions.clear();
    retryDelay = retryMinMs;
    if (!nextUid || !deps.remote) return;
    let raw: string | null = null;
    try {
      await metaChain;
      raw = await deps.storage.getItem(threadSyncMetaKey(nextUid));
    } catch (error) {
      log.warn('could not read the chat sync state', { code: toAppError(error).code });
    }
    if (gen !== generation) return;
    listen(nextUid, gen);
    if (!raw) return;
    let json: unknown = null;
    try {
      json = JSON.parse(raw);
    } catch {
      json = null;
    }
    const meta = metaSchema.safeParse(json);
    if (!meta.success) return;
    // Changes made before this read (none: the thread is not loaded yet) are kept as well.
    synced = meta.data.synced;
    seq += 1;
    if (meta.data.reset) reset = seq;
    if (meta.data.usage) usage = seq;
    for (const id of meta.data.messageIds) messages.set(id, seq);
    for (const id of meta.data.actionIds) actions.set(id, seq);
  }

  /** Website: shows the server copy plus what is still pending whenever the document changes. */
  function listen(forUid: string, gen: number): void {
    if (!deps.remote?.listen) return;
    stopListening = deps.remote.listen(forUid, (current, fromCache) => {
      // a copy the server hasn't confirmed (right after loading, often "no document yet") would hide synced messages
      if (fromCache || gen !== generation || !host || !synced) return;
      const local = host.getThread();
      if (!local) return;
      const server = current ? parseThreadDocument(current) : null;
      if (current && !server) return;
      host.replace(mergeThreads(server, local, pendingChanges(), 'local'));
    });
  }

  function noteChange(previous: ThreadState, next: ThreadState, event: ThreadEvent['type']): void {
    if (!deps.remote || !uid) return;
    seq += 1;
    if (event === 'reset') {
      reset = seq;
      messages.clear();
      actions.clear();
    } else {
      const before = new Map(previous.messages.map((m) => [m.id, m]));
      for (const message of next.messages) if (before.get(message.id) !== message) messages.set(message.id, seq);
      for (const [id, state] of Object.entries(next.actions)) if (previous.actions[id] !== state) actions.set(id, seq);
      if (previous.usage !== next.usage) usage = seq;
      if (previous.followUpsRequested !== next.followUpsRequested) followUps = seq;
    }
    persistMeta();
    schedule(debounceMs);
  }

  async function runOnce(): Promise<void> {
    const forUid = uid;
    const forHost = host;
    const gen = generation;
    if (!deps.remote || !forUid || !forHost || !forHost.getThread()) return;
    const startSeq = seq;
    const snapshot = { messages: new Map(messages), actions: new Map(actions), reset, usage, followUps };
    const pending = pendingChanges();
    const writeWanted = hasPending();
    const seen: { unreadable: boolean; local: ThreadState | null } = { unreadable: false, local: null };

    let result: { current: ThreadDocData | null; written: ThreadDocData | null };
    try {
      result = await deps.remote.transact(forUid, (current) => {
        seen.unreadable = false;
        seen.local = null;
        if (gen !== generation) return null;
        const local = forHost.getThread();
        if (!local) return null;
        const server = current ? parseThreadDocument(current) : null;
        if (current && !server) {
          seen.unreadable = true;
          return null;
        }
        seen.local = local;
        if (!writeWanted) return null;
        const merged = mergeThreads(server, local, pending, 'save');
        // Nothing to keep yet: no empty document for every account that opens the assistant.
        if (!current && merged.messages.length === 0 && !pending.reset) return null;
        return toThreadDocument(merged, now().toISOString());
      });
    } catch (error) {
      if (gen !== generation) return;
      const code = (error as { code?: unknown }).code;
      log.warn('could not sync the chat history', { code: typeof code === 'string' ? code.slice(0, 60) : toAppError(error).code });
      schedule(retryDelay);
      retryDelay = Math.min(retryDelay * 2, retryMaxMs);
      return;
    }
    if (gen !== generation) return;
    retryDelay = retryMinMs;
    if (seen.unreadable) {
      log.warn('the shared chat history has an unknown format; it is left as it is');
      return;
    }
    const used = seen.local;
    if (!used) return;

    // What the write took is no longer pending (unless it changed again meanwhile or was held back).
    const held = heldBackIds(used, pending);
    synced = true;
    for (const [id, at] of snapshot.messages) if (messages.get(id) === at && !held.messageIds.has(id)) messages.delete(id);
    for (const [id, at] of snapshot.actions) if (actions.get(id) === at && !held.actionIds.has(id)) actions.delete(id);
    if (reset === snapshot.reset) reset = 0;
    if (usage === snapshot.usage) usage = 0;
    if (followUps === snapshot.followUps) followUps = 0;
    persistMeta();

    const serverDoc = result.written ?? result.current;
    const server = serverDoc ? parseThreadDocument(serverDoc) : null;
    const local = forHost.getThread();
    if (local) forHost.replace(mergeThreads(server, local, pendingChanges(), 'local'));
    // Changed while the transaction ran: write again soon.
    if (seq !== startSeq) schedule(debounceMs);
  }

  function syncNow(): Promise<void> {
    if (!deps.remote || !uid) return Promise.resolve();
    clearTimer();
    chain = chain.then(runOnce).catch((error: unknown) => {
      log.warn('chat history sync failed', { code: toAppError(error).code });
    });
    return chain;
  }

  async function forget(forUid: string): Promise<void> {
    try {
      await metaChain;
      await deps.storage.removeItem(threadSyncMetaKey(forUid));
    } catch (error) {
      log.warn('could not delete the chat sync state', { code: toAppError(error).code });
    }
  }

  deps.foreground?.subscribe(() => {
    if (uid && host) void syncNow();
  });

  return { bind, noteChange, syncNow, forget };
}
