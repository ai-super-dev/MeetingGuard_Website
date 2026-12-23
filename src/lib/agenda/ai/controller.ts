/**
 * Ported from the app (src/services/ai/controller.ts, v2): the chat conversation, framework-free
 * (the React hook subscribes to it). One controller per page, bound to the signed-in user:
 * - loads and stores the thread per user (MAX_STORED_MESSAGES kept, MAX_REQUEST_MESSAGES sent);
 * - one request at a time, so replies never interleave;
 * - runs CONFIRMED actions only (confirm / confirmAll), one run per action; create_note is
 *   saved as soon as the reply arrives, with Undo on its card, as on the phone;
 * - drops answers that arrive after a reset or a user switch (generation counter);
 * - on sign-out: clears memory and deletes the stored thread of this browser;
 * - every stored change goes to the shared chat history (threadSync.ts); a merged server copy
 *   replaces the thread without being reported back.
 */
import { quotaUsageFromError, type AssistantClient } from './client';
import { AI_CONTRACT_VERSION, AI_LIMITS, MEETING_ID_PATTERN, isAutoAppliedAction, type AiAction, type AppLanguage, type AssistantRequest } from './contract';
import {
  assignActionIds,
  buildRequestMessages,
  createEmptyThread,
  detectFailedRequest,
  selectLatestPendingActionIds,
  selectPendingActionIds,
  threadReducer,
  type ThreadEvent,
} from './conversation';
import { AppError, toAppError } from './errors';
import type { ActionExecutor } from './executor';
import { createLocalId, followUpEntry } from './ids';
import { sameThread } from './threadMerge';
import type { ThreadStore } from './threadStore';
import type { ThreadSync, ThreadSyncHost } from './threadSync';
import type { ActionResult, AiDoneResult, AssistantSnapshot, ChatMessage, FailedRequest, NoteUndoOutcome } from './types';

const log = {
  warn: (message: string, data?: unknown) => console.warn(`[ai.controller] ${message}`, data ?? ''),
  error: (message: string, data?: unknown) => console.error(`[ai.controller] ${message}`, data ?? ''),
};

type Unsubscribe = () => void;

export interface AssistantController {
  getSnapshot(): AssistantSnapshot;
  subscribe(listener: () => void): Unsubscribe;
  /** Switches to (or clears) the signed-in user; loads the stored thread. */
  setUid(uid: string | null): Promise<void>;
  /** Sign-out: clears memory and this browser's copy of the thread. */
  endSession(): Promise<void>;
  send(text: string, options?: { origin?: 'typed' | 'suggestion' }): Promise<void>;
  startFollowUp(meetingId: string, occurrence?: string | null): Promise<void>;
  startDebrief(meetingId: string, transcript: string): Promise<void>;
  retry(): Promise<void>;
  confirm(actionId: string): Promise<ActionResult>;
  confirmAll(): Promise<ActionResult[]>;
  /** The newest reply's pending actions only (what a plain "yes" means). */
  confirmLatest(): Promise<ActionResult[]>;
  reject(actionId: string): void;
  /** Deletes the note a create_note saved, while it is unchanged. */
  undoNote(actionId: string): Promise<NoteUndoOutcome>;
  reset(): Promise<void>;
  /** Checks the cards again (after the meetings, tasks or notes changed). */
  refreshPreviews(): Promise<void>;
}

export interface SessionSource {
  getActiveUid(): string | null;
  /** Called with the new uid on session start and null on session end. */
  subscribe(listener: (uid: string | null) => void): Unsubscribe;
}

export interface AssistantControllerDeps {
  client: AssistantClient;
  executor: Pick<ActionExecutor, 'preview' | 'execute'> & Partial<Pick<ActionExecutor, 'undoNote'>>;
  store: ThreadStore;
  /** Request context at send time. */
  /** `language` is the page language. */
  getContext(): { language: AppLanguage; timezone: string; now: Date };
  /** Requests is switched on for this site, so the chat may hand requests to it. */
  requestsEnabled?: () => boolean;
  session?: SessionSource;
  createId?: (prefix: string) => string;
  /** Shared chat history on the server (absent = the thread stays in this browser). */
  sync?: ThreadSync;
}

function initialSnapshot(uid: string | null): AssistantSnapshot {
  return {
    uid,
    isLoaded: false,
    thread: createEmptyThread(),
    isSending: false,
    error: null,
    failedRequest: null,
    followUpInFlight: null,
    debriefInFlight: null,
  };
}

export function createAssistantController(deps: AssistantControllerDeps): AssistantController {
  const createId = deps.createId ?? ((prefix: string) => createLocalId(prefix));
  const listeners = new Set<() => void>();
  let snapshot = initialSnapshot(null);
  /** Bumped on user switch / reset: late responses and results of an older generation are dropped. */
  let generation = 0;
  let saveChain: Promise<void> = Promise.resolve();
  let saveScheduled = false;
  let requestChain: Promise<void> = Promise.resolve();
  const executions = new Map<string, Promise<ActionResult>>();
  const followUpsInProgress = new Set<string>();
  let pendingFollowUp: { meetingId: string; occurrence: string | null } | null = null;
  /** Resolves when the thread of the current user is loaded (send() waits for it). */
  let loading: Promise<void> = Promise.resolve();

  function emit(): void {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        log.error('assistant listener failed', error);
      }
    }
  }

  function update(patch: Partial<AssistantSnapshot>): void {
    snapshot = { ...snapshot, ...patch };
    emit();
  }

  function schedulePersist(): void {
    if (saveScheduled) return;
    saveScheduled = true;
    saveChain = saveChain
      .then(async () => {
        saveScheduled = false;
        const { uid, isLoaded, thread } = snapshot;
        if (!uid || !isLoaded) return;
        await deps.store.save(uid, thread);
      })
      .catch((error: unknown) => {
        saveScheduled = false;
        log.error('could not save the assistant thread', error);
      });
  }

  function apply(event: ThreadEvent, persist = true): void {
    const previous = snapshot.thread;
    const thread = threadReducer(previous, event);
    if (thread === previous) return;
    update({ thread });
    if (persist) {
      schedulePersist();
      deps.sync?.noteChange(previous, thread, event.type);
    }
  }

  /** The thread merged with the server copy: shown and stored, never reported back as a change. */
  function syncHost(uid: string): ThreadSyncHost {
    return {
      getThread: () => (snapshot.uid === uid && snapshot.isLoaded ? snapshot.thread : null),
      replace(thread) {
        if (snapshot.uid !== uid || !snapshot.isLoaded) return;
        const previous = snapshot.thread;
        if (sameThread(previous, thread)) return;
        update({ thread });
        schedulePersist();
        const changed = new Set(Object.keys(thread.actions).filter((id) => previous.actions[id] !== thread.actions[id]));
        if (changed.size > 0) void previewAll((id) => changed.has(id));
      },
    };
  }

  function enqueue(task: () => Promise<void>): Promise<void> {
    const run = requestChain.then(task);
    requestChain = run.catch(() => undefined);
    return run;
  }

  async function previewAll(filter: (actionId: string) => boolean): Promise<void> {
    const gen = generation;
    const targets = Object.values(snapshot.thread.actions).filter(
      (state) => filter(state.action.id) && (state.status === 'proposed' || state.status === 'failed' || state.action.type === 'list'),
    );
    await Promise.all(
      targets.map(async (state) => {
        try {
          const preview = await deps.executor.preview(state.action);
          if (gen === generation) apply({ type: 'preview', actionId: state.action.id, preview }, false);
        } catch (error) {
          log.warn('could not preview an assistant action', { type: state.action.type, code: toAppError(error).code });
        }
      }),
    );
  }

  async function runRequest(kind: FailedRequest, userMessageId: string | null): Promise<void> {
    const gen = generation;
    if (!snapshot.uid) return;
    const followUpMeetingId = kind.mode === 'followup' ? kind.meetingId : null;
    const debriefMeetingId = kind.mode === 'debrief' ? kind.meetingId : null;
    apply({ type: 'request_started', userMessageId });
    update({ isSending: true, error: null, failedRequest: null, followUpInFlight: followUpMeetingId, debriefInFlight: debriefMeetingId });

    try {
      const context = deps.getContext();
      // v4: tell the server which proposals are still on screen, so plain consent ("yes I
      // confirm", in any wording) resolves them instead of producing duplicates.
      const pendingActions =
        kind.mode === 'chat'
          ? selectLatestPendingActionIds(snapshot.thread)
              .flatMap((actionId) => {
                const state = snapshot.thread.actions[actionId];
                return state && state.status === 'proposed' && state.action.summary.length > 0
                  ? [{ type: state.action.type, summary: state.action.summary.slice(0, AI_LIMITS.maxSummaryChars) }]
                  : [];
              })
              .slice(0, AI_LIMITS.maxActions)
          : [];
      // A debrief sends the transcript alone: the model turns that one message into tasks and
      // must not be steered by earlier chat turns.
      const debriefMessage = kind.mode === 'debrief' ? snapshot.thread.messages.find((m) => m.id === kind.userMessageId) : undefined;
      const request: AssistantRequest = {
        messages:
          kind.mode === 'chat'
            ? buildRequestMessages(snapshot.thread.messages)
            : debriefMessage
              ? buildRequestMessages([debriefMessage], 1)
              : [],
        language: context.language,
        timezone: context.timezone,
        nowIso: context.now.toISOString(),
        mode: kind.mode,
        // Follow-up and debrief both name the meeting that ended.
        followUpMeetingId: followUpMeetingId ?? debriefMeetingId,
        // v5: tells the server which capabilities this build can parse (task action types).
        contractVersion: AI_CONTRACT_VERSION,
        ...(pendingActions.length > 0 ? { pendingActions } : {}),
        ...(kind.mode === 'chat' && deps.requestsEnabled?.() === true ? { requestsEnabled: true } : {}),
      };
      const response = await deps.client.send(request);
      if (gen !== generation) return;
      const replyId = createId('a_');
      const actions = assignActionIds(replyId, response.actions);
      const reply: ChatMessage = {
        id: replyId,
        role: 'assistant',
        content: response.reply,
        createdAt: new Date().toISOString(),
        actionIds: actions.map((a) => a.id),
        suggestions: response.suggestions,
        followUpMeetingId,
        ...(debriefMeetingId ? { debriefMeetingId } : {}),
        ...(response.startRequest ? { startRequest: response.startRequest.text } : {}),
      };
      apply({ type: 'request_succeeded', userMessageId, reply, actions, usage: response.usage, followUpMeetingId, followUpOccurrence: kind.mode === 'followup' ? (kind.occurrence ?? null) : null });
      update({ isSending: false, followUpInFlight: null, debriefInFlight: null });
      // v4: the model judged the message as plain consent/refusal of the pending proposals.
      // Only honored when we sent pending proposals and nothing new was proposed; the cards
      // then run through exactly the same paths as the on-screen buttons.
      const resolution = pendingActions.length > 0 && actions.length === 0 ? (response.resolution ?? null) : null;
      if (resolution === 'confirm') {
        await confirmLatest();
      } else if (resolution === 'reject') {
        for (const actionId of selectLatestPendingActionIds(snapshot.thread)) reject(actionId);
      }
      // M15: a note never leaves the account, so it is saved at once (Undo on the card).
      for (const action of actions) {
        if (isAutoAppliedAction(action) && gen === generation) await confirm(action.id);
      }
      const newIds = new Set(actions.map((a) => a.id));
      void previewAll((id) => newIds.has(id));
    } catch (error) {
      if (gen !== generation) return;
      const appError = toAppError(error, 'upstream_error');
      apply({ type: 'request_failed', userMessageId, usage: quotaUsageFromError(appError) });
      update({ isSending: false, error: appError, failedRequest: kind, followUpInFlight: null, debriefInFlight: null });
    }
  }

  async function load(uid: string, gen: number): Promise<void> {
    const syncBound = deps.sync ? deps.sync.bind(uid, syncHost(uid)).catch(() => undefined) : Promise.resolve();
    let thread = createEmptyThread();
    try {
      thread = await deps.store.load(uid);
    } catch (error) {
      // Unreadable storage: continue with an empty thread (it replaces the stored one on the next save).
      log.warn('could not load the assistant thread', toAppError(error).code);
    }
    await syncBound;
    if (gen !== generation) return;
    update({ thread, isLoaded: true, failedRequest: detectFailedRequest(thread) });
    void previewAll(() => true);
    if (deps.sync) void deps.sync.syncNow();
    if (pendingFollowUp) {
      const { meetingId, occurrence } = pendingFollowUp;
      pendingFollowUp = null;
      void startFollowUp(meetingId, occurrence);
    }
  }

  async function setUid(uid: string | null): Promise<void> {
    if (uid === snapshot.uid) return;
    generation += 1;
    const gen = generation;
    executions.clear();
    followUpsInProgress.clear();
    snapshot = initialSnapshot(uid);
    emit();
    if (!uid) {
      if (deps.sync) void deps.sync.bind(null, null);
      loading = Promise.resolve();
      return;
    }
    loading = load(uid, gen);
    await loading;
  }

  async function endSession(): Promise<void> {
    const previousUid = snapshot.uid;
    pendingFollowUp = null;
    await setUid(null);
    if (!previousUid) return;
    // A save that was already running could re-create the key the data layer just wiped.
    await saveChain;
    try {
      await deps.store.clear(previousUid);
    } catch (error) {
      log.warn('could not delete the assistant thread', toAppError(error).code);
    }
    await deps.sync?.forget(previousUid);
  }

  async function send(text: string, options: { origin?: 'typed' | 'suggestion' } = {}): Promise<void> {
    const content = text.trim().slice(0, AI_LIMITS.maxMessageChars);
    if (content === '') return;
    if (!snapshot.uid) {
      update({ error: new AppError('unauthenticated', 'No active session') });
      return;
    }
    if (!snapshot.isLoaded) await loading;
    if (!snapshot.isLoaded || !snapshot.uid) {
      update({ error: new AppError('unauthenticated', 'No active session') });
      return;
    }
    const message: ChatMessage = {
      id: createId('u_'),
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
      actionIds: [],
      suggestions: [],
      // Chip text is model-written: the server never treats it as typed by the user.
      ...(options.origin === 'suggestion' ? { origin: 'suggestion' as const } : {}),
    };
    apply({ type: 'user_message', message });
    await enqueue(() => runRequest({ mode: 'chat' }, message.id));
  }

  async function startFollowUp(meetingId: string, occurrence: string | null = null): Promise<void> {
    if (!MEETING_ID_PATTERN.test(meetingId)) {
      log.warn('ignoring an invalid follow-up meeting id');
      return;
    }
    if (!snapshot.isLoaded) {
      pendingFollowUp = { meetingId, occurrence };
      return;
    }
    // One request per occurrence: an entry with the plain id (saved before occurrences were told
    // apart, or by a meeting that did not repeat yet) does not hold back a later occurrence.
    const entry = followUpEntry(meetingId, occurrence);
    if (snapshot.thread.followUpsRequested.includes(entry) || followUpsInProgress.has(entry)) return;
    followUpsInProgress.add(entry);
    try {
      await enqueue(() => runRequest({ mode: 'followup', meetingId, ...(entry !== meetingId && occurrence !== null ? { occurrence } : {}) }, null));
    } finally {
      followUpsInProgress.delete(entry);
    }
  }

  /**
   * v7: a debrief of an ended meeting. The transcript is shown as the user's message (labelled
   * with the meeting) and sent alone in debrief mode; the reply's create_task proposals are
   * ordinary cards the user confirms one by one. A meeting can be debriefed any number of times.
   */
  async function startDebrief(meetingId: string, transcript: string): Promise<void> {
    if (!MEETING_ID_PATTERN.test(meetingId)) {
      log.warn('ignoring an invalid debrief meeting id');
      return;
    }
    const content = transcript.trim().slice(0, AI_LIMITS.maxMessageChars);
    if (content === '') return;
    if (!snapshot.isLoaded) await loading;
    if (!snapshot.isLoaded || !snapshot.uid) {
      update({ error: new AppError('unauthenticated', 'No active session') });
      return;
    }
    const message: ChatMessage = {
      id: createId('u_'),
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
      actionIds: [],
      suggestions: [],
      debriefMeetingId: meetingId,
    };
    apply({ type: 'user_message', message });
    await enqueue(() => runRequest({ mode: 'debrief', meetingId, userMessageId: message.id }, message.id));
  }

  async function retry(): Promise<void> {
    const failed = snapshot.failedRequest;
    if (!failed || snapshot.isSending) return;
    if (failed.mode === 'followup') {
      update({ failedRequest: null, error: null });
      await startFollowUp(failed.meetingId, failed.occurrence ?? null);
      return;
    }
    if (failed.mode === 'debrief') {
      if (!snapshot.thread.messages.some((m) => m.id === failed.userMessageId)) {
        update({ failedRequest: null, error: null });
        return;
      }
      await enqueue(() => runRequest(failed, failed.userMessageId));
      return;
    }
    const lastUser = [...snapshot.thread.messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) {
      update({ failedRequest: null, error: null });
      return;
    }
    await enqueue(() => runRequest({ mode: 'chat' }, lastUser.id));
  }

  /**
   * v6 combined requests: a create_task draft can point at the create_meeting action of the same
   * response (`meetingActionId`) because the server cannot know the id that meeting will get.
   * Resolve it here, where the executed results live, and return null when that meeting has not
   * run or did not produce one - the task is then created unlinked rather than refused. The value
   * travels beside the action, never inside it, so the idempotency key stays stable.
   */
  function resolveLinkedMeetingId(action: AiAction): string | null {
    if (action.type !== 'create_task') return null;
    // assignActionIds already remapped this to the sibling's thread-local id.
    const target = action.task.meetingActionId;
    if (target == null || action.task.meetingId !== null) return null;
    const source = snapshot.thread.actions[target];
    if (!source || source.action.type !== 'create_meeting') return null;
    if (source.status !== 'done' || source.result?.status !== 'done') return null;
    return source.result.meetingIds[0] ?? null;
  }

  function confirm(actionId: string): Promise<ActionResult> {
    const state = snapshot.thread.actions[actionId];
    if (!state) return Promise.reject(new AppError('not_found', 'Unknown assistant action'));
    const running = executions.get(actionId);
    if (running) return running;
    if (state.status === 'done' && state.result) return Promise.resolve(state.result);
    if (state.status === 'rejected') {
      return Promise.resolve({
        status: 'failed',
        actionId,
        type: state.action.type,
        error: new AppError('cancelled', 'The action was dismissed'),
      });
    }
    const gen = generation;
    apply({ type: 'execute_started', actionId });
    const promise = (async (): Promise<ActionResult> => {
      let result: ActionResult;
      try {
        result = await deps.executor.execute(state.action, {
          linkedMeetingId: resolveLinkedMeetingId(state.action),
        });
      } catch (error) {
        result = { status: 'failed', actionId, type: state.action.type, error: toAppError(error) };
      }
      if (gen === generation) {
        apply({ type: 'execute_finished', actionId, result });
        void previewAll((id) => id !== actionId);
      }
      return result;
    })().finally(() => {
      executions.delete(actionId);
    });
    executions.set(actionId, promise);
    return promise;
  }

  async function confirmAll(): Promise<ActionResult[]> {
    return confirmIds(selectPendingActionIds(snapshot.thread));
  }

  /** The newest reply's proposals only (plain consent, typed or spoken). */
  async function confirmLatest(): Promise<ActionResult[]> {
    return confirmIds(selectLatestPendingActionIds(snapshot.thread));
  }

  async function confirmIds(actionIds: readonly string[]): Promise<ActionResult[]> {
    const results: ActionResult[] = [];
    for (const actionId of actionIds) {
      // Sequential on purpose: later actions may depend on earlier ones (create, then share).
      const state = snapshot.thread.actions[actionId];
      if (!state || state.status !== 'proposed') continue;
      results.push(await confirm(actionId));
    }
    return results;
  }

  function reject(actionId: string): void {
    apply({ type: 'rejected', actionId });
  }

  async function undoNote(actionId: string): Promise<NoteUndoOutcome> {
    const state = snapshot.thread.actions[actionId];
    const result = state?.result as AiDoneResult | null | undefined;
    if (!state || state.action.type !== 'create_note' || state.status !== 'done' || result?.status !== 'done') {
      throw new AppError('not_found', 'No saved note to undo');
    }
    if (result.noteUndone === true) return 'gone';
    const noteId = result.noteIds?.[0];
    if (noteId === undefined) throw new AppError('not_found', 'No saved note to undo');
    if (!deps.executor.undoNote) throw new AppError('not_implemented', 'Undo is not available');
    const gen = generation;
    const outcome = await deps.executor.undoNote(noteId);
    if (gen === generation && outcome !== 'changed') apply({ type: 'note_undone', actionId });
    return outcome;
  }

  async function reset(): Promise<void> {
    generation += 1;
    executions.clear();
    followUpsInProgress.clear();
    apply({ type: 'reset' });
    update({ isSending: false, error: null, failedRequest: null, followUpInFlight: null, debriefInFlight: null });
    await saveChain;
  }

  const controller: AssistantController = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setUid,
    endSession,
    send,
    startFollowUp,
    startDebrief,
    retry,
    confirm,
    confirmAll,
    confirmLatest,
    reject,
    undoNote,
    reset,
    refreshPreviews: () => previewAll(() => true),
  };

  if (deps.session) {
    deps.session.subscribe((uid) => {
      if (uid === null) void endSession();
      else void setUid(uid);
    });
    const initialUid = deps.session.getActiveUid();
    if (initialUid) void setUid(initialUid);
  }

  return controller;
}
