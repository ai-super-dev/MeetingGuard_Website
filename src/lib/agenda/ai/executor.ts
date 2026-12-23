/**
 * Ported from the app (src/services/ai/actionExecutor.ts, v2): runs the chat's actions the user
 * CONFIRMED (the assistant itself never changes anything).
 *
 * - Writes go through the website store (store.ts), the same saves as the forms, so the phone
 *   sends them on to the calendars as usual. Zoom links follow the store's own rules.
 * - Once per action: `actionIdempotencyKey(action)` is recorded after success; running it again
 *   resolves `{ status: "done", duplicate: true }`. A double click shares one run. Creates use
 *   the same fixed ids as the phone (ids.ts), so an action confirmed on both never runs twice.
 *   bulk_update records each moved meeting, so a retry never moves one twice.
 * - Google Meet: the calendar sync creates the link (server or phone), never this page: with
 *   Google Calendar connected the result says "on its way", otherwise why there is none.
 * - Sharing opens the email app (mailto) or the browser's share panel; the result names what was
 *   opened, never that the message was sent. A closed share panel stays proposed.
 * - Never throws: failures resolve `{ status: "failed", error: AppError }`.
 * - create_note is saved at once by the controller (isAutoAppliedAction) and can be undone while
 *   the note is unchanged.
 */
import type { Meeting, MeetingInput, MeetingPatch, Note, NoteInput, Task, TaskInput, TaskPatch } from "../types";
import type { AiAction, AiMeetingChanges, AiTaskChanges, AiTaskDraft, BulkUpdateAction, ConferenceDetails, CreateNoteAction, UpdateMeetingAction } from "./contract";
import { AppError, toAppError } from "./errors";
import { actionIdempotencyKey, aiMeetingIdForAction, aiNoteIdForAction, aiTaskIdForAction } from "./ids";
import { changesToPatch, draftToCreateInput, findOverlaps, isInPast, occurrencePatchOf, shiftedStartAt, wantsMeetLink, windowAfterChanges, windowOfDraft, type TimeWindow } from "./mapping";
import { buildMailtoUrl, buildShareContent, type AssistantFormatter } from "./presentation";
import type { ActionExecutionContext, ActionPreview, ActionResult, ActionWarning, AiDoneResult, ExecutedStore, NoteUndoOutcome } from "./types";

const log = { warn: (message: string, data?: unknown) => console.warn(`[ai.executor] ${message}`, data ?? "") };

/** What the executor reads and writes: the website store, or a test double. */
export interface ChatDataPort {
  /** Every meeting that isn't deleted. */
  meetings(): readonly Meeting[];
  createMeeting(input: MeetingInput, id: string): Promise<Meeting>;
  updateMeeting(id: string, patch: MeetingPatch): Promise<Meeting>;
  removeMeeting(id: string): Promise<void>;
  updateOccurrence(id: string, key: string, patch: { startAt?: string; durationMinutes?: number; title?: string }): Promise<void>;
  cancelOccurrence(id: string, key: string): Promise<void>;
  editFollowing(id: string, key: string, patch: MeetingPatch): Promise<{ master: Meeting; created: Meeting | null }>;
  /** false when nothing of the series is left (split at its first date). */
  deleteFollowing(id: string, key: string): Promise<boolean>;
  tasks(): readonly Task[];
  createTask(input: TaskInput, id: string): Promise<Task>;
  updateTask(id: string, patch: TaskPatch): Promise<Task>;
  deleteTask(id: string): Promise<void>;
  notes(): readonly Note[];
  createNote(input: NoteInput, id: string): Promise<Note>;
  deleteNote(id: string): Promise<void>;
  /** Google Calendar sync is on for this account (it creates the Meet links). */
  googleCalendarConnected(): boolean;
  /** The Microsoft To Do / Google Tasks list new tasks go to, or null when that sync is off. */
  todoListName(): string | null;
  gtasksListName(): string | null;
}

/** How a shared meeting leaves the page. */
export interface ShareAdapter {
  /** Opens the email app with a mailto: link. Throws when it can't. */
  openMailComposer(url: string): Promise<void>;
  /** The browser's share panel, or a copy to the clipboard. "dismissed" when the user closed it. */
  shareText(content: { title: string; message: string }): Promise<"shared" | "dismissed">;
}

export interface ActionExecutorDeps {
  data: ChatDataPort;
  sharing: ShareAdapter;
  executed: ExecutedStore;
  getUid(): string | null;
  getFormatter(): AssistantFormatter;
  now?: () => Date;
}

export interface ActionExecutor {
  preview(action: AiAction): Promise<ActionPreview>;
  execute(action: AiAction, context?: ActionExecutionContext): Promise<ActionResult>;
  undoNote(noteId: string): Promise<NoteUndoOutcome>;
}

function referencedMeetingIds(action: AiAction): string[] {
  switch (action.type) {
    case "create_meeting":
      return [];
    case "update_meeting":
    case "delete_meeting":
    case "share_meeting":
      return [action.meetingId];
    case "bulk_update":
    case "list":
      return [...new Set(action.meetingIds)];
    case "create_task":
      return action.task.meetingId !== null ? [action.task.meetingId] : [];
    case "update_task":
      return action.changes.meetingId != null ? [action.changes.meetingId] : [];
    case "delete_task":
    case "list_tasks":
      return [];
    case "create_note":
      return action.note.meetingId !== null ? [action.note.meetingId] : [];
    case "list_notes":
      return [];
  }
}

function referencedTaskIds(action: AiAction): string[] {
  switch (action.type) {
    case "update_task":
    case "delete_task":
      return [action.taskId];
    case "list_tasks":
      return [...new Set(action.taskIds)];
    default:
      return [];
  }
}

const referencedNoteIds = (action: AiAction): string[] => (action.type === "list_notes" ? [...new Set(action.noteIds)] : []);

/** `linkedMeetingId` resolves the draft's meetingActionId (the meeting a sibling create_meeting made). */
function taskDraftToInput(draft: AiTaskDraft, linkedMeetingId?: string | null): TaskInput {
  return {
    title: draft.title,
    description: draft.description,
    dueDate: draft.dueDate,
    dueTime: draft.dueTime,
    reminderMinutesBefore: draft.reminderMinutesBefore,
    meetingId: draft.meetingId ?? linkedMeetingId ?? null,
    people: draft.people.map((person) => ({ name: person.name, email: person.email })),
  };
}

function taskChangesToPatch(changes: AiTaskChanges): TaskPatch {
  const patch: TaskPatch = {};
  if (changes.title !== undefined) patch.title = changes.title;
  if (changes.description !== undefined) patch.description = changes.description;
  if (changes.dueDate !== undefined) patch.dueDate = changes.dueDate;
  if (changes.dueTime !== undefined) patch.dueTime = changes.dueTime;
  if (changes.reminderMinutesBefore !== undefined) patch.reminderMinutesBefore = changes.reminderMinutesBefore;
  if (changes.meetingId !== undefined) patch.meetingId = changes.meetingId;
  if (changes.people !== undefined) patch.people = changes.people.map((person) => ({ name: person.name, email: person.email }));
  if (changes.status !== undefined) patch.status = changes.status;
  return patch;
}

const failed = (action: AiAction, error: AppError): ActionResult => ({ status: "failed", actionId: action.id, type: action.type, error });

const changesTouchTime = (changes: AiMeetingChanges | null) => !!changes && (changes.startAt !== undefined || changes.durationMinutes !== undefined || changes.allDay !== undefined);

/** One date of a series only when the action says so AND the meeting really repeats. */
function occurrenceTarget(action: Pick<UpdateMeetingAction, "scope" | "occurrenceDate">, meeting: Meeting | null | undefined): string | null {
  if (action.scope !== "occurrence" || action.occurrenceDate == null) return null;
  return meeting && meeting.recurrence !== null ? action.occurrenceDate : null;
}

/** "This and the following" only when the action says so AND the meeting really repeats. */
function followingTarget(action: Pick<UpdateMeetingAction, "scope" | "occurrenceDate">, meeting: Meeting | null | undefined): string | null {
  if (action.scope !== "following" || action.occurrenceDate == null) return null;
  return meeting && meeting.recurrence !== null ? action.occurrenceDate : null;
}

/** The store's own errors ("Meeting not found", a timed-out save) as AppError. */
function storeError(error: unknown): AppError {
  const appError = toAppError(error);
  if (appError.code !== "unknown") return appError;
  const message = error instanceof Error ? error.message : "";
  if (/not found/i.test(message)) return new AppError("not_found", message, { cause: error });
  if (/timed out/i.test(message)) return new AppError("timeout", message, { cause: error });
  if (typeof navigator !== "undefined" && navigator.onLine === false) return new AppError("offline", "Browser is offline", { cause: error });
  return appError;
}

export function createActionExecutor(deps: ActionExecutorDeps): ActionExecutor {
  const now = deps.now ?? (() => new Date());
  const inFlight = new Map<string, Promise<ActionResult>>();
  const { data } = deps;

  const getMeeting = (id: string) => data.meetings().find((m) => m.id === id && m.deletedAt === null) ?? null;
  const getTask = (id: string) => data.tasks().find((t) => t.id === id) ?? null;
  const getNote = (id: string) => data.notes().find((n) => n.id === id) ?? null;

  function loadReferenced(ids: readonly string[]) {
    const found: Meeting[] = [];
    const missing: string[] = [];
    for (const id of ids) {
      const meeting = getMeeting(id);
      if (meeting) found.push(meeting);
      else missing.push(id);
    }
    return { found, missing };
  }

  function overlapsFor(windows: readonly TimeWindow[], excludeIds: readonly string[]): Meeting[] {
    const existing = data.meetings();
    const byId = new Map<string, Meeting>();
    for (const window of windows) for (const meeting of findOverlaps(window, existing, excludeIds)) byId.set(meeting.id, meeting);
    return [...byId.values()];
  }

  /** Addresses that are not on `meeting` yet (all of them when it is unknown). */
  function notYetOn(meeting: Meeting | undefined, emails: readonly string[]): string[] {
    const known = new Set((meeting?.participants ?? []).map((p) => p.email.trim().toLowerCase()));
    return [...new Set(emails.map((email) => email.trim().toLowerCase()))].filter((email) => !known.has(email));
  }

  async function preview(action: AiAction): Promise<ActionPreview> {
    const { found, missing } = loadReferenced(referencedMeetingIds(action));
    const taskIds = referencedTaskIds(action);
    const foundTasks = taskIds.map(getTask).filter((t): t is Task => t !== null);
    const missingTasks = taskIds.filter((id) => !getTask(id));
    const noteIds = referencedNoteIds(action);
    const foundNotes = noteIds.map(getNote).filter((n): n is Note => n !== null);
    const missingNotes = noteIds.filter((id) => !getNote(id));
    const warnings: ActionWarning[] = [];
    if (missing.length > 0) warnings.push("meeting_not_found");
    if (missingTasks.length > 0) warnings.push("task_not_found");
    let overlapping: Meeting[] = [];
    let newPeople: string[] = [];
    let calendarConnected: boolean | null = null;
    const at = now();

    const checkMeet = (conference: ConferenceDetails | null | undefined) => {
      if (!wantsMeetLink(conference)) return;
      calendarConnected = data.googleCalendarConnected();
      if (!calendarConnected) warnings.push("google_meet_needs_calendar");
    };

    switch (action.type) {
      case "create_meeting": {
        const window = windowOfDraft(action.meeting);
        if (isInPast(window, at)) warnings.push("start_in_past");
        overlapping = overlapsFor([window], []);
        checkMeet(action.meeting.conference);
        break;
      }
      case "update_meeting": {
        const meeting = found[0];
        if (action.changes.participants) newPeople = notYetOn(meeting, action.changes.participants.map((p) => p.email));
        if (meeting && (occurrenceTarget(action, meeting) !== null || followingTarget(action, meeting) !== null)) {
          // one date (or the first date of "this and following"): only a new start moves it
          if (action.changes.startAt !== undefined) {
            const window: TimeWindow = { startAt: new Date(action.changes.startAt).toISOString(), durationMinutes: action.changes.durationMinutes ?? meeting.durationMinutes, allDay: false };
            if (isInPast(window, at)) warnings.push("start_in_past");
            overlapping = overlapsFor([window], [meeting.id]);
          }
        } else if (meeting && changesTouchTime(action.changes)) {
          const window = windowAfterChanges(meeting, action.changes);
          if (isInPast(window, at)) warnings.push("start_in_past");
          overlapping = overlapsFor([window], [meeting.id]);
        }
        checkMeet(action.changes.conference);
        break;
      }
      case "bulk_update": {
        const windows: TimeWindow[] = [];
        for (const meeting of found) {
          const startAt = action.shiftMinutes !== null ? shiftedStartAt(meeting, action.shiftMinutes) : meeting.startAt;
          if (startAt === null) continue;
          windows.push(windowAfterChanges({ ...meeting, startAt }, action.changes));
        }
        if (action.shiftMinutes !== null || changesTouchTime(action.changes)) {
          if (windows.some((w) => isInPast(w, at))) warnings.push("start_in_past");
          overlapping = overlapsFor(
            windows,
            found.map((m) => m.id),
          );
        }
        checkMeet(action.changes?.conference);
        break;
      }
      case "share_meeting":
        if (action.channel === "email" && action.recipients.length === 0) warnings.push("no_recipients");
        if (action.channel === "email") newPeople = notYetOn(found[0], action.recipients);
        break;
      default:
        break;
    }
    if (overlapping.length > 0) warnings.push("overlaps_existing");
    if (newPeople.length > 0) warnings.push("new_people");
    return {
      action,
      meetings: found,
      missingMeetingIds: missing,
      tasks: foundTasks,
      missingTaskIds: missingTasks,
      warnings,
      overlapping,
      calendarConnected,
      newPeople,
      todoListName: action.type === "create_task" ? data.todoListName() : null,
      gtasksListName: action.type === "create_task" ? data.gtasksListName() : null,
      ...(action.type === "list_notes" ? { notes: foundNotes, missingNoteIds: missingNotes } : {}),
    };
  }

  /** The Meet link of a saved meeting: the calendar sync adds it when Google Calendar is connected. */
  function noteMeetLink(result: AiDoneResult): void {
    if (data.googleCalendarConnected()) {
      result.meetLinkPending = true;
      return;
    }
    result.meetLinkCreated = false;
    result.meetLinkError = "calendar_not_connected";
  }

  const done = (action: AiAction, meetingIds: string[], extra: Partial<AiDoneResult> = {}): AiDoneResult => ({ status: "done", actionId: action.id, type: action.type, meetingIds, duplicate: false, ...extra });

  function requireMeeting(id: string): Meeting {
    const meeting = getMeeting(id);
    if (!meeting) throw new AppError("not_found", "Meeting not found", { details: { meetingId: id } });
    return meeting;
  }

  async function runCreate(action: Extract<AiAction, { type: "create_meeting" }>): Promise<AiDoneResult> {
    const meeting = await data.createMeeting(draftToCreateInput(action.meeting, action.confidence), aiMeetingIdForAction(action));
    const result = done(action, [meeting.id]);
    if (wantsMeetLink(action.meeting.conference) && !meeting.conference?.url) noteMeetLink(result);
    return result;
  }

  async function runUpdate(action: Extract<AiAction, { type: "update_meeting" }>): Promise<AiDoneResult> {
    const current = requireMeeting(action.meetingId);
    const occurrenceDate = occurrenceTarget(action, current);
    if (occurrenceDate !== null) {
      // "only this date": a change on the series, never a new meeting
      await data.updateOccurrence(current.id, occurrenceDate, occurrencePatchOf(action.changes));
      return done(action, [current.id]);
    }
    const followingDate = followingTarget(action, current);
    if (followingDate !== null) {
      // "this and following": the series is split and the whole change goes to the new part
      const { master, created } = await data.editFollowing(current.id, followingDate, changesToPatch(action.changes, current));
      const target = created ?? master;
      const result = done(action, created !== null ? [master.id, created.id] : [master.id]);
      if (wantsMeetLink(action.changes.conference) && !target.conference?.url) noteMeetLink(result);
      return result;
    }
    const updated = await data.updateMeeting(current.id, changesToPatch(action.changes, current));
    const result = done(action, [updated.id]);
    if (wantsMeetLink(action.changes.conference) && !updated.conference?.url) noteMeetLink(result);
    return result;
  }

  async function runDelete(action: Extract<AiAction, { type: "delete_meeting" }>): Promise<AiDoneResult> {
    const current = requireMeeting(action.meetingId);
    const occurrenceDate = occurrenceTarget(action, current);
    if (occurrenceDate !== null) await data.cancelOccurrence(current.id, occurrenceDate);
    else {
      const followingDate = followingTarget(action, current);
      if (followingDate !== null) await data.deleteFollowing(current.id, followingDate);
      else await data.removeMeeting(current.id);
    }
    return done(action, [current.id]);
  }

  async function runBulk(uid: string, key: string, action: BulkUpdateAction): Promise<AiDoneResult> {
    const alreadyDone = new Set(await deps.executed.getProgress(uid, key));
    const updatedIds: string[] = [...alreadyDone];
    const skipped: string[] = [];
    const failures: AppError[] = [];
    let meetRequested = 0;

    for (const id of [...new Set(action.meetingIds)]) {
      if (alreadyDone.has(id)) continue;
      const current = getMeeting(id);
      if (!current) {
        skipped.push(id);
        continue;
      }
      const patch: MeetingPatch = action.changes ? changesToPatch(action.changes, current) : {};
      if (action.shiftMinutes !== null) {
        const startAt = shiftedStartAt(current, action.shiftMinutes);
        if (startAt === null) {
          skipped.push(id);
          continue;
        }
        patch.startAt = startAt;
      }
      let updated: Meeting;
      try {
        updated = await data.updateMeeting(id, patch);
      } catch (error) {
        // offline or a slow server: the rest would fail too, so a later retry goes on from here
        const appError = storeError(error);
        if (appError.retryable) throw appError;
        log.warn("bulk update: one meeting failed", { code: appError.code });
        failures.push(appError);
        skipped.push(id);
        continue;
      }
      updatedIds.push(id);
      await deps.executed.markProgress(uid, key, id);
      if (action.changes && wantsMeetLink(action.changes.conference) && !updated.conference?.url) meetRequested += 1;
    }

    if (updatedIds.length === 0) {
      const first = failures[0];
      if (first !== undefined) throw first;
      throw new AppError("not_found", "None of the meetings could be updated", { details: { skipped: skipped.length } });
    }
    const result = done(action, updatedIds);
    if (skipped.length > 0) result.skippedMeetingIds = skipped;
    if (meetRequested > 0) noteMeetLink(result);
    return result;
  }

  async function runShare(action: Extract<AiAction, { type: "share_meeting" }>): Promise<ActionResult> {
    const meeting = requireMeeting(action.meetingId);
    const fmt = deps.getFormatter();
    if (action.channel === "email" && action.recipients.length > 0) {
      const content = buildShareContent(fmt, meeting, { message: action.message });
      try {
        await deps.sharing.openMailComposer(buildMailtoUrl(action.recipients, content));
        return done(action, [meeting.id], { delivery: "mail_composer", recipients: [...action.recipients] });
      } catch (error) {
        log.warn("no email app; using the share panel", toAppError(error).code);
      }
      const withRecipients = buildShareContent(fmt, meeting, { message: action.message, recipients: action.recipients });
      const outcome = await deps.sharing.shareText({ title: withRecipients.subject, message: withRecipients.body });
      if (outcome === "dismissed") return failed(action, new AppError("cancelled", "Share panel closed"));
      return done(action, [meeting.id], { delivery: "system_share", recipients: [...action.recipients] });
    }
    const content = buildShareContent(fmt, meeting, { message: action.message });
    const outcome = await deps.sharing.shareText({ title: content.subject, message: content.body });
    if (outcome === "dismissed") return failed(action, new AppError("cancelled", "Share panel closed"));
    return done(action, [meeting.id], { delivery: "system_share" });
  }

  function requireTask(id: string): Task {
    const task = getTask(id);
    if (!task) throw new AppError("not_found", "Task not found", { details: { taskId: id } });
    return task;
  }

  async function runCreateNote(action: CreateNoteAction): Promise<AiDoneResult> {
    const note = await data.createNote({ title: action.note.title, content: action.note.content, category: action.note.category, meetingId: action.note.meetingId, pinned: false }, aiNoteIdForAction(action));
    return done(action, note.meetingId !== null ? [note.meetingId] : [], { noteIds: [note.id] });
  }

  async function undoNote(noteId: string): Promise<NoteUndoOutcome> {
    const note = getNote(noteId);
    if (!note) return "gone";
    // edited or pinned on the Notes page since: it is the user's note now
    if (note.updatedAt !== note.createdAt) return "changed";
    try {
      await data.deleteNote(noteId);
    } catch (error) {
      const appError = storeError(error);
      if (appError.code === "not_found") return "gone";
      throw appError;
    }
    return "undone";
  }

  async function run(action: AiAction, key: string, context?: ActionExecutionContext): Promise<ActionResult> {
    if (action.type === "list") return done(action, loadReferenced(action.meetingIds).found.map((m) => m.id));
    if (action.type === "list_tasks") return done(action, [], { taskIds: action.taskIds.filter((id) => getTask(id) !== null) });
    if (action.type === "list_notes") return done(action, [], { noteIds: action.noteIds.filter((id) => getNote(id) !== null) });

    const uid = deps.getUid();
    if (!uid) return failed(action, new AppError("unauthenticated", "No active session"));

    const previous = await deps.executed.getDone(uid, key);
    if (previous) return { ...previous, duplicate: true };

    let result: ActionResult;
    switch (action.type) {
      case "create_meeting":
        result = await runCreate(action);
        break;
      case "update_meeting":
        result = await runUpdate(action);
        break;
      case "delete_meeting":
        result = await runDelete(action);
        break;
      case "bulk_update":
        result = await runBulk(uid, key, action);
        break;
      case "share_meeting":
        result = await runShare(action);
        break;
      case "create_task": {
        const task = await data.createTask(taskDraftToInput(action.task, context?.linkedMeetingId), aiTaskIdForAction(action));
        result = done(action, [], { taskIds: [task.id] });
        break;
      }
      case "update_task": {
        const current = requireTask(action.taskId);
        const updated = await data.updateTask(current.id, taskChangesToPatch(action.changes));
        result = done(action, [], { taskIds: [updated.id], ...(current.status !== "done" && updated.status === "done" ? { taskCompleted: true } : {}) });
        break;
      }
      case "delete_task": {
        const current = requireTask(action.taskId);
        await data.deleteTask(current.id);
        result = done(action, [], { taskIds: [current.id] });
        break;
      }
      case "create_note":
        result = await runCreateNote(action);
        break;
    }
    if (result.status === "done") await deps.executed.markDone(uid, key, result);
    return result;
  }

  return {
    preview,
    undoNote,
    execute(action, context) {
      const key = actionIdempotencyKey(action);
      const running = inFlight.get(key);
      if (running) return running;
      const promise = run(action, key, context)
        .catch((error: unknown): ActionResult => {
          const appError = storeError(error);
          if (appError.code !== "not_found" && appError.code !== "cancelled") log.warn("chat action failed", { type: action.type, code: appError.code });
          return failed(action, appError);
        })
        .finally(() => inFlight.delete(key));
      inFlight.set(key, promise);
      return promise;
    },
  };
}
