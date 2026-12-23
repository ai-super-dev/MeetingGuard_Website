/**
 * The AI chat's types: the app's (src/services/ai/types.ts and the assistant part of
 * src/core/contracts.ts), over the website's own meeting, task and note records.
 */
import type { Meeting, Note, Task } from "../types";
import type { AiAction, AiActionType, AssistantUsage } from "./contract";
import type { AppError, AppErrorCode } from "./errors";

/* ---------- Conversation ---------- */

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  /** Ids of the proposed actions of this assistant message. */
  actionIds: string[];
  suggestions: string[];
  /** User messages: "suggestion" when sent by clicking a suggestion (model-written text). Never stored. */
  origin?: "typed" | "suggestion";
  /** User messages only: absent = delivered; "sending" while the request runs; "failed" when it did not go through. */
  delivery?: "sending" | "failed";
  /** Assistant replies of a post-meeting follow-up carry the meeting (W4). */
  followUpMeetingId?: string | null;
  /** A debrief's transcript and reply carry the meeting (W4; kept on this device only, as in the app). */
  debriefMeetingId?: string | null;
  /** A reply that hands a request to Requests carries its text (a button opens it). */
  startRequest?: string;
}

export type ActionWarning =
  | "meeting_not_found"
  | "start_in_past"
  | "overlaps_existing"
  | "google_meet_needs_calendar"
  | "no_recipients"
  | "new_people"
  | "task_not_found";

export interface ActionPreview {
  action: AiAction;
  /** Referenced meetings that exist (for the confirmation card). */
  meetings: Meeting[];
  missingMeetingIds: string[];
  tasks?: Task[];
  missingTaskIds?: string[];
  warnings: ActionWarning[];
  /** Meetings a new time would overlap with. */
  overlapping: Meeting[];
  /** Whether Google Calendar is connected (null when not relevant). */
  calendarConnected: boolean | null;
  /** share / update: addresses that are not on the meeting yet, listed on the card. */
  newPeople?: string[];
  /** create_task: the Microsoft To Do and Google Tasks lists the task goes to (null when that sync is off). */
  todoListName?: string | null;
  gtasksListName?: string | null;
  /** list_notes: the notes that still exist. */
  notes?: Note[];
  missingNoteIds?: string[];
}

export type AiDoneResult = {
  status: "done";
  actionId: string;
  type: AiActionType;
  meetingIds: string[];
  taskIds?: string[];
  /** This action had already run (nothing done again). */
  duplicate: boolean;
  /** share_meeting: how it left the website (never claimed otherwise). */
  delivery?: "google_invite" | "mail_composer" | "system_share";
  meetLinkCreated?: boolean;
  skippedMeetingIds?: string[];
  meetLinkError?: AppErrorCode | null;
  /** The server adds the Google Meet link with its next calendar run. */
  meetLinkPending?: boolean;
  recipients?: string[];
  taskCompleted?: boolean;
  noteIds?: string[];
  noteUndone?: boolean;
};

export type AiFailedResult = { status: "failed"; actionId: string; type: AiActionType; error: AppError };
export type ActionResult = AiDoneResult | AiFailedResult;

export interface ProposedActionState {
  action: AiAction;
  status: "proposed" | "executing" | "done" | "failed" | "rejected";
  preview: ActionPreview | null;
  result: ActionResult | null;
}

export interface ThreadState {
  /** Oldest first; at most MAX_STORED_MESSAGES. */
  messages: ChatMessage[];
  /** Proposed actions by their thread-unique id. */
  actions: Record<string, ProposedActionState>;
  /** Last known AI actions usage (from the last answer or a quota error). */
  usage: AssistantUsage | null;
  /** Meetings whose post-meeting follow-up was already requested (never asked again). */
  followUpsRequested: string[];
}

/** What retry() sends again. */
export type FailedRequest = { mode: "chat" } | { mode: "followup"; meetingId: string; occurrence?: string } | { mode: "debrief"; meetingId: string; userMessageId: string };

/** What Undo did to a note the assistant saved: "changed" = edited since (kept), "gone" = no longer there. */
export type NoteUndoOutcome = "undone" | "gone" | "changed";

/** Values resolved for one execution, outside the action so its idempotency key never changes. */
export interface ActionExecutionContext {
  /** The meeting a sibling create_meeting produced, for a create_task draft's meetingActionId. */
  linkedMeetingId?: string | null;
}

export interface AssistantSnapshot {
  uid: string | null;
  /** false until this user's thread was loaded. */
  isLoaded: boolean;
  thread: ThreadState;
  isSending: boolean;
  error: AppError | null;
  failedRequest: FailedRequest | null;
  followUpInFlight: string | null;
  debriefInFlight: string | null;
}

/** Per-browser records of actions already done (mg:{uid}:assistant.executed), so a double click never runs one twice. */
export interface ExecutedStore {
  getDone(uid: string, key: string): Promise<AiDoneResult | null>;
  markDone(uid: string, key: string, result: AiDoneResult): Promise<void>;
  /** Sub-steps of a multi-meeting action that already succeeded (a retry skips them). */
  getProgress(uid: string, key: string): Promise<string[]>;
  markProgress(uid: string, key: string, meetingId: string): Promise<void>;
}
