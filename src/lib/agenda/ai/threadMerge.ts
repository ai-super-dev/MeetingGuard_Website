/**
 * Ported from the app (src/services/ai/threadMerge.ts, v2), Dusko's merge rule of the shared chat
 * history. Keep it identical to the app's copy.
 */
/**
 * Sven's point 3: the merge rule of the shared chat history (users/{uid}/assistant/thread).
 * Pure and unit-tested; the website follows the same rule.
 *
 * - The server copy is the base. A device adds ONLY what it changed itself since its last read:
 *   the messages it created or changed and the action states it changed (`PendingChanges`).
 *   Everything else comes from the server, so a device that was open a long time never brings
 *   back messages another device cleared.
 * - A local reset ("new chat") empties messages and actions on the server; usage and the
 *   follow-ups already requested stay.
 * - Action states only move forward: proposed < executing < failed < rejected < done. A finished
 *   state is never replaced by an older proposed or executing one.
 * - followUpsRequested is a union (newest MAX_FOLLOW_UPS_REMEMBERED). The newest
 *   MAX_STORED_MESSAGES messages by createdAt are kept, and only the actions they point to.
 * - 'save' mode builds what is written: a message still sending and an action still executing
 *   are held back (an executing action that the server does not know yet is written as proposed).
 *   'local' mode builds what the device shows: its own pending entries win, local previews and
 *   local-only message fields are kept.
 */
import { MAX_FOLLOW_UPS_REMEMBERED, MAX_STORED_MESSAGES } from './conversation';
import type { ChatMessage, ProposedActionState, ThreadState } from './types';

/** firestore.rules isValidAssistantThread: actions map size. */
export const MAX_SERVER_ACTIONS = 300;

export interface PendingChanges {
  /** First sync of this device: everything it has is uploaded (union with the server copy). */
  all: boolean;
  reset: boolean;
  usage: boolean;
  messageIds: ReadonlySet<string>;
  actionIds: ReadonlySet<string>;
}

export const NO_PENDING_CHANGES: PendingChanges = Object.freeze({
  all: false,
  reset: false,
  usage: false,
  messageIds: new Set<string>(),
  actionIds: new Set<string>(),
});

export type MergeMode = 'save' | 'local';

const ACTION_RANK: Record<ProposedActionState['status'], number> = {
  proposed: 0,
  executing: 1,
  failed: 2,
  rejected: 3,
  done: 4,
};

export function actionRank(status: ProposedActionState['status']): number {
  return ACTION_RANK[status];
}

function withoutUndefined<T extends object>(value: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) result[key] = entry;
  return result as T;
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The server's version of a message, keeping the fields only this device stores (debrief label). */
function serverMessageForDevice(mine: ChatMessage, theirs: ChatMessage): ChatMessage {
  const merged = { ...mine, ...withoutUndefined(theirs) } as ChatMessage;
  if (theirs.delivery === undefined) delete merged.delivery;
  return sameJson(merged, mine) ? mine : merged;
}

function resultKey(state: ProposedActionState): string {
  const result = state.result;
  if (!result) return 'null';
  if (result.status === 'done') return JSON.stringify(result);
  return JSON.stringify({ status: result.status, code: result.error.code, message: result.error.message });
}

/** The server's version of an action, keeping this device's preview (and object) when nothing changed. */
function serverActionForDevice(mine: ProposedActionState, theirs: ProposedActionState): ProposedActionState {
  if (mine.status === theirs.status && resultKey(mine) === resultKey(theirs)) return mine;
  return { ...theirs, preview: mine.preview };
}

function byCreatedAt(messages: ChatMessage[]): ChatMessage[] {
  return messages
    .map((message, index) => ({ message, index }))
    .sort((a, b) => {
      if (a.message.createdAt < b.message.createdAt) return -1;
      if (a.message.createdAt > b.message.createdAt) return 1;
      return a.index - b.index;
    })
    .map((entry) => entry.message);
}

export function mergeThreads(server: ThreadState | null, local: ThreadState, pending: PendingChanges, mode: MergeMode): ThreadState {
  const base: ThreadState =
    server && !pending.reset
      ? server
      : { messages: [], actions: {}, usage: server?.usage ?? null, followUpsRequested: server?.followUpsRequested ?? [] };
  const isPendingMessage = (id: string): boolean => pending.all || pending.messageIds.has(id);
  const isPendingAction = (id: string): boolean => pending.all || pending.actionIds.has(id);

  // Messages: the server's, then this device's own changes.
  const localMessages = new Map(local.messages.map((m) => [m.id, m]));
  const byId = new Map<string, ChatMessage>();
  for (const message of base.messages) {
    const mine = localMessages.get(message.id);
    byId.set(message.id, mode === 'local' && mine ? serverMessageForDevice(mine, message) : message);
  }
  for (const message of local.messages) {
    if (!isPendingMessage(message.id)) continue;
    if (mode === 'save' && message.delivery === 'sending') continue;
    byId.set(message.id, message);
  }
  const messages = byCreatedAt([...byId.values()]).slice(-MAX_STORED_MESSAGES);

  // Actions: the server's, then this device's own changes when they are not behind the server's.
  const all: Record<string, ProposedActionState> = {};
  for (const [id, state] of Object.entries(base.actions)) {
    const mine = local.actions[id];
    all[id] = mode === 'local' && mine ? serverActionForDevice(mine, state) : state;
  }
  for (const [id, state] of Object.entries(local.actions)) {
    const theirs = base.actions[id];
    if (!isPendingAction(id)) {
      // Running on this device right now: never hidden by a pull.
      if (mode === 'local' && state.status === 'executing' && !theirs) all[id] = state;
      continue;
    }
    if (mode === 'save' && state.status === 'executing') {
      if (!theirs) all[id] = { ...state, status: 'proposed', result: null };
      continue;
    }
    if (theirs && actionRank(theirs.status) > actionRank(state.status)) continue;
    all[id] = state;
  }
  const referenced = new Set(messages.flatMap((m) => m.actionIds));
  const actions: Record<string, ProposedActionState> = {};
  let count = 0;
  for (const [id, state] of Object.entries(all)) {
    const keep = referenced.has(id) || (mode === 'local' && state.status === 'executing');
    if (!keep) continue;
    if (mode === 'save' && count >= MAX_SERVER_ACTIONS) break;
    actions[id] = state;
    count += 1;
  }

  const followUps = [...base.followUpsRequested];
  for (const id of local.followUpsRequested) if (!followUps.includes(id)) followUps.push(id);
  const followUpsRequested = followUps.slice(-MAX_FOLLOW_UPS_REMEMBERED);

  let usage = pending.all || pending.usage ? (local.usage ?? base.usage) : (base.usage ?? local.usage);
  if (mode === 'local' && usage !== local.usage && local.usage && usage && sameJson(usage, local.usage)) usage = local.usage;

  return { messages, actions, usage, followUpsRequested };
}

/** Pending entries that 'save' held back (still sending or executing): they stay pending after the write. */
export function heldBackIds(local: ThreadState, pending: PendingChanges): { messageIds: Set<string>; actionIds: Set<string> } {
  const messageIds = new Set<string>();
  const actionIds = new Set<string>();
  for (const message of local.messages) {
    if (message.delivery === 'sending' && (pending.all || pending.messageIds.has(message.id))) messageIds.add(message.id);
  }
  for (const [id, state] of Object.entries(local.actions)) {
    if (state.status === 'executing' && (pending.all || pending.actionIds.has(id))) actionIds.add(id);
  }
  return { messageIds, actionIds };
}

/** Same content for the screen (the controller skips a re-render when a pull changed nothing). */
export function sameThread(a: ThreadState, b: ThreadState): boolean {
  if (a === b) return true;
  if (a.messages.length !== b.messages.length) return false;
  for (let i = 0; i < a.messages.length; i += 1) if (a.messages[i] !== b.messages[i]) return false;
  const aIds = Object.keys(a.actions);
  if (aIds.length !== Object.keys(b.actions).length) return false;
  for (const id of aIds) if (a.actions[id] !== b.actions[id]) return false;
  return sameJson(a.usage, b.usage) && sameJson(a.followUpsRequested, b.followUpsRequested);
}
