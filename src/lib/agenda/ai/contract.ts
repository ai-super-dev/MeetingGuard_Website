/**
 * The assistant part of the app's callable contract (src/core/aiContract.ts in the app, v2 branch,
 * the same file functions/src/shared/aiContract.ts copies): the request the website sends to the
 * "assistant" callable, the proposals it gets back and the errors. Kept as a copy, not rewritten,
 * so the website checks requests and answers exactly as the phone app does. When the app's
 * contract changes, copy these sections again (lines AI_CONTRACT_VERSION, the enums and limits,
 * and the schemas from "Primitive schemas" to "Errors").
 *
 * The rules it encodes (from the app's header):
 * - The assistant never executes changes. It returns a reply plus proposed actions; the client shows
 *   a confirmation card for every action and executes confirmed ones itself.
 * - Meeting ids in actions always come from the user's own meetings that the server loaded.
 * - A conference { provider google_meet, url null } means "create a real Google Meet link".
 * - v8: create_note is the one proposal applied at once (Undo instead of a confirm step).
 * - A8: with requestsEnabled the reply may carry startRequest, handed to Requests by a button.
 */
import { z } from "zod";
export const AI_CONTRACT_VERSION = 8;

/** Longest wait for the assistant callable (the app's ASSISTANT_CALL_TIMEOUT_MS). */
export const ASSISTANT_CALL_TIMEOUT_MS = 70_000;

export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];

/**
 * M12: app interface languages. The UI (and the in-app AI chat reply) can be any of these; the
 * surfaces that stay en/es (the meeting `language` field, the executive assistant, the WhatsApp
 * assistant frame) take `toBaseLanguage(...)` of it. Do not widen LANGUAGES instead.
 */
export const APP_LANGUAGES = ['en', 'es', 'pt', 'fr', 'de'] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

/** The en/es language for a surface that stays en/es: 'es' stays 'es', everything else is 'en'. */
export function toBaseLanguage(language: AppLanguage | string): Language {
  return language === 'es' ? 'es' : 'en';
}

/** M16 (Dusko): the languages of the executive assistant (Requests): the five app languages. */
export const MATTER_LANGUAGES = APP_LANGUAGES;
export type MatterLanguage = AppLanguage;

/** M16: a matter language from any string (unknown values are English). */
export function toMatterLanguage(language: string | null | undefined): MatterLanguage {
  return (MATTER_LANGUAGES as readonly string[]).includes(language ?? '') ? (language as MatterLanguage) : 'en';
}

/** A8: 'assistant' is the plan with the executive assistant (Requests); above premium. */
export const PLANS = ['free', 'pro', 'premium', 'assistant'] as const;
export type Plan = (typeof PLANS)[number];

/**
 * AI allowances per plan (server-enforced; functions/src/assistant/quota.ts):
 * - free: the introductory allowance. A window of `windowDays` days that starts with the user's
 *   first AI action, `total` actions in all, at most `perDay` per UTC day. A8 (Francisco's plans,
 *   behind the server switch SUBSCRIPTION_V2_ENABLED): after the window, `afterWindowPerMonth`
 *   actions per UTC calendar month; without the switch AI needs a subscription after the window.
 *   Manual creation, viewing, export and scheduled reminders stay free.
 * - pro / premium / assistant: `perMonth` actions per subscription month, renewing on the monthly
 *   anniversary of the subscription start (yearly subscribers included; a UTC calendar month
 *   when the start is unknown). The WhatsApp sublimits of Stage 3 count inside these numbers.
 */
export const AI_ALLOWANCES = {
  free: { kind: 'introductory', windowDays: 7, total: 10, perDay: 3, afterWindowPerMonth: 10 },
  pro: { kind: 'monthly', perMonth: 100 },
  premium: { kind: 'monthly', perMonth: 400 },
  assistant: { kind: 'monthly', perMonth: 400 },
} as const;

/** The headline number of each plan (free: the window total; paid: per month). */
export const PLAN_AI_LIMITS: Readonly<Record<Plan, number>> = {
  free: AI_ALLOWANCES.free.total,
  pro: AI_ALLOWANCES.pro.perMonth,
  premium: AI_ALLOWANCES.premium.perMonth,
  assistant: AI_ALLOWANCES.assistant.perMonth,
};

/** Replies that only ask for missing details are not charged, this many times in a row. */
export const CLARIFICATIONS_PER_ACTION = 2;

/** Which allowance an AssistantUsage describes. */
export const USAGE_PERIODS = ['day', 'window', 'month'] as const;
export type UsagePeriod = (typeof USAGE_PERIODS)[number];

export const CONFERENCE_PROVIDERS = ['zoom', 'teams', 'google_meet', 'other'] as const;
export type ConferenceProvider = (typeof CONFERENCE_PROVIDERS)[number];

export const LOCATION_TYPES = ['physical', 'virtual', 'hybrid'] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

export const ASSISTANT_MODES = ['chat', 'followup', 'debrief'] as const;
export type AssistantMode = (typeof ASSISTANT_MODES)[number];

export const AI_ACTION_TYPES = [
  'create_meeting',
  'update_meeting',
  'delete_meeting',
  'share_meeting',
  'bulk_update',
  'list',
  // v5 (only ever sent to clients whose request said contractVersion >= 5):
  'create_task',
  'update_task',
  'delete_task',
  'list_tasks',
  // v8 (only ever sent to clients whose request said contractVersion >= 8):
  'create_note',
  'list_notes',
] as const;
export type AiActionType = (typeof AI_ACTION_TYPES)[number];

export const SHARE_CHANNELS = ['email', 'system_share'] as const;
export type ShareChannel = (typeof SHARE_CHANNELS)[number];

/** v4: how the user's latest message resolved the pending proposals (assistantResponseSchema). */
export const PENDING_RESOLUTIONS = ['confirm', 'reject'] as const;
export type PendingResolution = (typeof PENDING_RESOLUTIONS)[number];

/** v5: task status values the assistant may set (mirrors TASK_STATUSES in core/types.ts). */
export const TASK_ACTION_STATUSES = ['open', 'done'] as const;
export type TaskActionStatus = (typeof TASK_ACTION_STATUSES)[number];

/** v8: note categories the assistant may pick (mirrors NOTE_CATEGORIES in core/types.ts). */
export const NOTE_ACTION_CATEGORIES = ['general', 'work', 'ideas', 'personal'] as const;
export type NoteActionCategory = (typeof NOTE_ACTION_CATEGORIES)[number];

export const RECURRENCE_FREQS = ['daily', 'weekly', 'monthly'] as const;
export type RecurrenceFreq = (typeof RECURRENCE_FREQS)[number];

/** ISO weekday codes, Monday first (weeks start on Monday for weekly rules). */
export const RECURRENCE_WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;
export type RecurrenceWeekday = (typeof RECURRENCE_WEEKDAYS)[number];

/**
 * How an update/delete applies to a recurring meeting. Absent scope = 'series' (v1 behavior).
 * 'following' (v3) = this and every later occurrence: the series is SPLIT at `occurrenceDate`
 * (src/core/recurrence.ts splitRecurrenceAt; repo ops editFollowing / deleteFollowing).
 */
export const RECURRENCE_EDIT_SCOPES = ['occurrence', 'series', 'following'] as const;
export type RecurrenceEditScope = (typeof RECURRENCE_EDIT_SCOPES)[number];

// ---------------------------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------------------------

export const AI_LIMITS = {
  maxMessages: 30,
  maxMessageChars: 4000,
  maxReplyChars: 8000,
  maxActions: 10,
  maxSuggestions: 5,
  maxSuggestionChars: 120,
  maxSummaryChars: 500,
  maxTitleChars: 200,
  maxDescriptionChars: 4000,
  maxTips: 10,
  maxTipChars: 300,
  maxParticipants: 100,
  maxRecipients: 20,
  maxShareMessageChars: 1000,
  maxBulkMeetings: 100,
  maxAlertTimes: 10,
  /** Longest "minutes before" an alert may be (7 days). */
  maxAlertMinutes: 10_080,
  /** Longest meeting (14 days, for multi-day all-day events). */
  maxDurationMinutes: 20_160,
  maxShiftMinutes: 10_080,
  maxRecurrenceInterval: 99,
  /** Two years of daily occurrences. */
  maxRecurrenceCount: 730,
} as const;

// ---------------------------------------------------------------------------------------------
// Primitive schemas
// ---------------------------------------------------------------------------------------------

/** IANA zone name, syntactic check only (e.g. "Europe/Madrid", "America/Argentina/Buenos_Aires", "UTC", "Etc/GMT+5"). */
export const TIME_ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/;
/** Meeting / document ids: Firestore-safe and never containing ':' (used as separator in notification ids). */
export const MEETING_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export const languageSchema = z.enum(LANGUAGES);
/** M12: the UI language (APP_LANGUAGES). Used only where a surface really speaks all five. */
export const appLanguageSchema = z.enum(APP_LANGUAGES);
/** M16: the language of a matter and of the matter callables (MATTER_LANGUAGES). */
export const matterLanguageSchema = z.enum(MATTER_LANGUAGES);
export const planSchema = z.enum(PLANS);
export const conferenceProviderSchema = z.enum(CONFERENCE_PROVIDERS);
export const locationTypeSchema = z.enum(LOCATION_TYPES);
/** ISO-8601 date-time with `Z` or a numeric offset. */
export const isoDateTimeSchema = z.iso.datetime({ offset: true });
export const timeZoneSchema = z.string().min(1).max(64).regex(TIME_ZONE_PATTERN);
export const emailSchema = z.email().max(254);
export const meetingIdSchema = z.string().regex(MEETING_ID_PATTERN);
/** http(s) URLs only (rejects javascript:, file:, intent: ...). */
export const httpUrlSchema = z.url({ protocol: /^https?$/ }).max(2048);
/** "Minutes before start" alert offsets. */
export const alertTimesSchema = z
  .array(z.number().int().min(0).max(AI_LIMITS.maxAlertMinutes))
  .max(AI_LIMITS.maxAlertTimes);
export const durationMinutesSchema = z.number().int().min(1).max(AI_LIMITS.maxDurationMinutes);

export const meetingLocationSchema = z.object({
  type: locationTypeSchema,
  /** Street address / room; null for purely virtual meetings. */
  address: z.string().max(500).nullable(),
  /** Join URL for virtual/hybrid meetings when it is not a conference link (else use `conference`). */
  virtualUrl: httpUrlSchema.nullable(),
});
export type MeetingLocation = z.infer<typeof meetingLocationSchema>;

export const conferenceDetailsSchema = z.object({
  provider: conferenceProviderSchema,
  /** Real join URL, or null when not known yet (never fabricated). */
  url: httpUrlSchema.nullable(),
  password: z.string().max(100).nullable(),
});
export type ConferenceDetails = z.infer<typeof conferenceDetailsSchema>;

export const aiParticipantSchema = z.object({
  email: emailSchema,
  name: z.string().max(200).nullable(),
});
export type AiParticipant = z.infer<typeof aiParticipantSchema>;

/** Local calendar date "YYYY-MM-DD" (an occurrence key in a meeting's timezone). */
export const LOCAL_DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const localDateKeySchema = z.string().regex(LOCAL_DATE_KEY_PATTERN);

/**
 * Recurrence rule (v1 subset; shared by the stored meeting model - src/core/recurrence.ts - and
 * the AI drafts, so the assistant proposes exactly what is stored). Every field is present and
 * nullable (strict tool schemas). Semantics:
 * - The first occurrence is the meeting's own start; the rule's timezone is the meeting's.
 * - byWeekday: weekly only; null = the first occurrence's weekday.
 * - byMonthDay: monthly only (1-31; months without that day are skipped); null = the first
 *   occurrence's day of month.
 * - until: INCLUSIVE UTC instant compared against original occurrence starts. count: total
 *   occurrences including the first. Never both; both null = endless.
 */
export const recurrenceRuleSchema = z
  .object({
    freq: z.enum(RECURRENCE_FREQS),
    interval: z.number().int().min(1).max(AI_LIMITS.maxRecurrenceInterval),
    byWeekday: z.array(z.enum(RECURRENCE_WEEKDAYS)).min(1).max(7).nullable(),
    byMonthDay: z.number().int().min(1).max(31).nullable(),
    until: isoDateTimeSchema.nullable(),
    count: z.number().int().min(1).max(AI_LIMITS.maxRecurrenceCount).nullable(),
  })
  .refine((r) => r.until === null || r.count === null, { message: 'until and count are exclusive', path: ['count'] })
  .refine((r) => r.byWeekday === null || r.freq === 'weekly', { message: 'byWeekday is weekly-only', path: ['byWeekday'] })
  .refine((r) => r.byMonthDay === null || r.freq === 'monthly', {
    message: 'byMonthDay is monthly-only',
    path: ['byMonthDay'],
  });
export type RecurrenceRule = z.infer<typeof recurrenceRuleSchema>;

// ---------------------------------------------------------------------------------------------
// Request
// ---------------------------------------------------------------------------------------------

export const MESSAGE_ORIGINS = ['typed', 'suggestion'] as const;
export type MessageOrigin = (typeof MESSAGE_ORIGINS)[number];

export const assistantMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(AI_LIMITS.maxMessageChars),
  /**
   * User messages only: 'suggestion' when the user tapped a suggestion chip. Chip text is written
   * by the model, so the server never treats it as something the user typed (links, passwords and
   * email addresses in it are not accepted). Absent = typed.
   */
  origin: z.enum(MESSAGE_ORIGINS).optional(),
});
export type AssistantMessage = z.infer<typeof assistantMessageSchema>;

/** v4: a proposal the app still shows as an unconfirmed card (type + its card summary). */
export const pendingActionBriefSchema = z.object({
  type: z.enum(AI_ACTION_TYPES),
  summary: z.string().min(1).max(AI_LIMITS.maxSummaryChars),
});
export type PendingActionBrief = z.infer<typeof pendingActionBriefSchema>;

export const assistantRequestSchema = z
  .object({
    /** Conversation so far, oldest first. In chat mode the last message must be from the user. */
    messages: z.array(assistantMessageSchema).max(AI_LIMITS.maxMessages),
    /** Reply language (UI language). M12: any APP_LANGUAGES entry. */
    language: appLanguageSchema,
    /** User's IANA time zone; relative dates ("tomorrow 4pm") are resolved in it. */
    timezone: timeZoneSchema,
    /** Client clock, informational (the server uses its own clock for quotas). */
    nowIso: isoDateTimeSchema,
    mode: z.enum(ASSISTANT_MODES),
    /** Required in followup and debrief mode: the meeting that just ended. */
    followUpMeetingId: meetingIdSchema.nullable(),
    /** v4, optional: proposals still awaiting confirmation in the app when this message was sent. */
    pendingActions: z.array(pendingActionBriefSchema).max(AI_LIMITS.maxActions).optional(),
    /**
     * v5, optional: the AI_CONTRACT_VERSION the client was built with. The server gates
     * capabilities whose responses an older client cannot parse (the task action types) on it.
     * Absent = v4 behavior.
     */
    contractVersion: z.number().int().min(1).max(1000).optional(),
    /** A8, optional: this build can open Requests (the matters flag). See the header note. */
    requestsEnabled: z.boolean().optional(),
  })
  .refine((r) => (r.mode !== 'followup' && r.mode !== 'debrief') || r.followUpMeetingId !== null, {
    message: 'followUpMeetingId is required in followup and debrief mode',
    path: ['followUpMeetingId'],
  })
  .refine(
    (r) => r.mode === 'followup' || (r.messages.length > 0 && r.messages[r.messages.length - 1]?.role === 'user'),
    { message: 'chat and debrief mode require a trailing user message', path: ['messages'] },
  );
export type AssistantRequest = z.infer<typeof assistantRequestSchema>;

// ---------------------------------------------------------------------------------------------
// Actions (proposals only)
// ---------------------------------------------------------------------------------------------

/** A meeting the assistant proposes to create. All fields present (nullable) for strict tool schemas. */
export const aiMeetingDraftSchema = z.object({
  title: z.string().min(1).max(AI_LIMITS.maxTitleChars),
  description: z.string().max(AI_LIMITS.maxDescriptionChars),
  /** Start instant, ISO-8601 with offset or Z. For all-day meetings: local midnight in `timezone`. */
  startAt: isoDateTimeSchema,
  durationMinutes: durationMinutesSchema,
  timezone: timeZoneSchema,
  allDay: z.boolean(),
  location: meetingLocationSchema.nullable(),
  conference: conferenceDetailsSchema.nullable(),
  participants: z.array(aiParticipantSchema).max(AI_LIMITS.maxParticipants),
  preparationTips: z.array(z.string().min(1).max(AI_LIMITS.maxTipChars)).max(AI_LIMITS.maxTips),
  /** Minutes-before alert offsets; null = user's default alert times. */
  customAlertTimes: alertTimesSchema.nullable(),
  language: languageSchema,
  /**
   * v2, additive: repeat rule ("every Monday at 9"), or null for a one-off meeting. OPTIONAL so
   * v1 responses still parse; a missing value means null. In changes, null REMOVES the rule
   * (the series collapses to a single meeting).
   */
  recurrence: recurrenceRuleSchema.nullable().optional(),
});
export type AiMeetingDraft = z.infer<typeof aiMeetingDraftSchema>;

/** Partial changes to an existing meeting. Absent key = unchanged; null (where allowed) = clear. */
export const aiMeetingChangesSchema = aiMeetingDraftSchema
  .partial()
  .refine((c) => Object.keys(c).length > 0, { message: 'changes must not be empty' });
export type AiMeetingChanges = z.infer<typeof aiMeetingChangesSchema>;

const actionBase = {
  /** Server-generated, unique within the response (e.g. "act_3f9k2"); used for idempotent execution. */
  id: z.string().min(1).max(64),
  /** One-line description in the request language, shown on the confirmation card. */
  summary: z.string().min(1).max(AI_LIMITS.maxSummaryChars),
  /** Model confidence 0-100. */
  confidence: z.number().int().min(0).max(100),
};

export const createMeetingActionSchema = z.object({
  type: z.literal('create_meeting'),
  ...actionBase,
  meeting: aiMeetingDraftSchema,
});

/** update_meeting changes allowed with scope 'occurrence' (the v1 per-occurrence override surface). */
export const OCCURRENCE_CHANGE_KEYS = ['startAt', 'durationMinutes', 'title'] as const;

export const updateMeetingActionSchema = z
  .object({
    type: z.literal('update_meeting'),
    ...actionBase,
    meetingId: meetingIdSchema,
    changes: aiMeetingChangesSchema,
    /**
     * v2, additive: when `meetingId` is a recurring meeting, 'occurrence' changes only the
     * occurrence at `occurrenceDate`, 'series' changes the whole series. v3 adds 'following':
     * this and every later occurrence (the series is split at `occurrenceDate`; the changes
     * apply to the new tail series, full change surface allowed). Absent (older client or
     * one-off meeting) = 'series'. Executors ignore the scope on non-recurring meetings.
     */
    scope: z.enum(RECURRENCE_EDIT_SCOPES).optional(),
    /**
     * Required with scope 'occurrence' or 'following': the ORIGINAL local date (meeting's
     * timezone) of the targeted / first affected occurrence.
     */
    occurrenceDate: localDateKeySchema.nullable().optional(),
  })
  .refine(
    (a) =>
      (a.scope !== 'occurrence' && a.scope !== 'following') ||
      (a.occurrenceDate !== null && a.occurrenceDate !== undefined),
    {
      message: 'scopes "occurrence" and "following" need occurrenceDate',
      path: ['occurrenceDate'],
    },
  )
  .refine(
    (a) => a.scope !== 'occurrence' || Object.keys(a.changes).every((key) => (OCCURRENCE_CHANGE_KEYS as readonly string[]).includes(key)),
    { message: 'occurrence-scoped changes may only set startAt, durationMinutes or title', path: ['changes'] },
  );

export const deleteMeetingActionSchema = z
  .object({
    type: z.literal('delete_meeting'),
    ...actionBase,
    meetingId: meetingIdSchema,
    /**
     * v2, additive: 'occurrence' cancels one occurrence of a series; 'series' (or absent)
     * deletes the meeting. v3 adds 'following': ends the series the day before
     * `occurrenceDate` (this and every later occurrence disappear; earlier ones stay).
     */
    scope: z.enum(RECURRENCE_EDIT_SCOPES).optional(),
    occurrenceDate: localDateKeySchema.nullable().optional(),
  })
  .refine(
    (a) =>
      (a.scope !== 'occurrence' && a.scope !== 'following') ||
      (a.occurrenceDate !== null && a.occurrenceDate !== undefined),
    {
      message: 'scopes "occurrence" and "following" need occurrenceDate',
      path: ['occurrenceDate'],
    },
  );

export const shareMeetingActionSchema = z
  .object({
    type: z.literal('share_meeting'),
    ...actionBase,
    meetingId: meetingIdSchema,
    /** Required (>= 1) for channel "email"; ignored for "system_share" (the OS sheet picks). */
    recipients: z.array(emailSchema).max(AI_LIMITS.maxRecipients),
    channel: z.enum(SHARE_CHANNELS),
    message: z.string().max(AI_LIMITS.maxShareMessageChars).nullable(),
  })
  .refine((a) => a.channel !== 'email' || a.recipients.length > 0, {
    message: 'email sharing needs at least one recipient',
    path: ['recipients'],
  });

export const bulkUpdateActionSchema = z
  .object({
    type: z.literal('bulk_update'),
    ...actionBase,
    meetingIds: z.array(meetingIdSchema).min(1).max(AI_LIMITS.maxBulkMeetings),
    /** Move every meeting by this many minutes (non-zero), or null. */
    shiftMinutes: z
      .number()
      .int()
      .min(-AI_LIMITS.maxShiftMinutes)
      .max(AI_LIMITS.maxShiftMinutes)
      .refine((n) => n !== 0, { message: 'shiftMinutes must not be 0' })
      .nullable(),
    /** Same changes applied to every meeting (never `startAt`), or null. */
    changes: aiMeetingChangesSchema.nullable(),
  })
  .refine((a) => a.shiftMinutes !== null || a.changes !== null, {
    message: 'bulk_update needs shiftMinutes or changes',
  })
  .refine((a) => a.changes === null || a.changes.startAt === undefined, {
    message: 'bulk_update changes cannot set startAt (use shiftMinutes)',
    path: ['changes', 'startAt'],
  });

/** Read-only: show these meetings (may be empty when nothing matched). */
export const listActionSchema = z.object({
  type: z.literal('list'),
  ...actionBase,
  meetingIds: z.array(meetingIdSchema).max(AI_LIMITS.maxBulkMeetings),
});

// ---- Tasks (v5) -----------------------------------------------------------------------------

export const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const localTimeKeySchema = z.string().regex(LOCAL_TIME_PATTERN);

/** Someone a task involves; a name is enough, the email is optional. */
export const aiTaskPersonSchema = z.object({
  name: z.string().min(1).max(200),
  email: emailSchema.nullable(),
});
export type AiTaskPerson = z.infer<typeof aiTaskPersonSchema>;

export const AI_TASK_LIMITS = {
  maxPeople: 20,
  maxReminderMinutes: 10_080,
} as const;

/**
 * A task the assistant proposes to create. Due date and time are LOCAL values in the user's
 * zone (the executor anchors them in the device zone); a reminder needs a due time.
 */
export const aiTaskDraftSchema = z
  .object({
    title: z.string().min(1).max(AI_LIMITS.maxTitleChars),
    description: z.string().max(AI_LIMITS.maxDescriptionChars),
    dueDate: localDateKeySchema.nullable(),
    dueTime: localTimeKeySchema.nullable(),
    reminderMinutesBefore: z.number().int().min(0).max(AI_TASK_LIMITS.maxReminderMinutes).nullable(),
    meetingId: meetingIdSchema.nullable(),
    /**
     * v6, additive: the `id` of a create_meeting action in the SAME response whose meeting this
     * task belongs to. Set only when that meeting does not exist yet, so `meetingId` is null and
     * the server has no id to give. The executor resolves it after creating the meeting and
     * creates an unlinked task when it cannot (the meeting failed, or an older server sent
     * nothing). Never both this and `meetingId`.
     */
    meetingActionId: z.string().min(1).max(64).nullable().optional(),
    people: z.array(aiTaskPersonSchema).max(AI_TASK_LIMITS.maxPeople),
  })
  .refine((t) => t.dueTime === null || t.dueDate !== null, { message: 'dueTime needs a dueDate', path: ['dueTime'] })
  .refine((t) => t.reminderMinutesBefore === null || t.dueTime !== null, {
    message: 'a reminder needs a due time',
    path: ['reminderMinutesBefore'],
  })
  .refine((t) => t.meetingActionId === null || t.meetingActionId === undefined || t.meetingId === null, {
    message: 'meetingActionId is only for a meeting that does not exist yet',
    path: ['meetingActionId'],
  });
export type AiTaskDraft = z.infer<typeof aiTaskDraftSchema>;

/**
 * Partial changes to an existing task. Absent key = unchanged; null (where allowed) = clear.
 * `status: 'done'` completes, `status: 'open'` reopens. The executor normalizes the due fields
 * (clearing the date clears the time and the reminder).
 */
export const aiTaskChangesSchema = z
  .object({
    title: z.string().min(1).max(AI_LIMITS.maxTitleChars),
    description: z.string().max(AI_LIMITS.maxDescriptionChars),
    dueDate: localDateKeySchema.nullable(),
    dueTime: localTimeKeySchema.nullable(),
    reminderMinutesBefore: z.number().int().min(0).max(AI_TASK_LIMITS.maxReminderMinutes).nullable(),
    meetingId: meetingIdSchema.nullable(),
    people: z.array(aiTaskPersonSchema).max(AI_TASK_LIMITS.maxPeople),
    status: z.enum(TASK_ACTION_STATUSES),
  })
  .partial()
  .refine((c) => Object.keys(c).length > 0, { message: 'changes must not be empty' });
export type AiTaskChanges = z.infer<typeof aiTaskChangesSchema>;

export const createTaskActionSchema = z.object({
  type: z.literal('create_task'),
  ...actionBase,
  task: aiTaskDraftSchema,
});

export const updateTaskActionSchema = z.object({
  type: z.literal('update_task'),
  ...actionBase,
  taskId: meetingIdSchema,
  changes: aiTaskChangesSchema,
});

export const deleteTaskActionSchema = z.object({
  type: z.literal('delete_task'),
  ...actionBase,
  taskId: meetingIdSchema,
});

/** Read-only: show these tasks (may be empty when nothing matched). */
export const listTasksActionSchema = z.object({
  type: z.literal('list_tasks'),
  ...actionBase,
  taskIds: z.array(meetingIdSchema).max(AI_LIMITS.maxBulkMeetings),
});

// ---- Notes (v8) -----------------------------------------------------------------------------

export const AI_NOTE_LIMITS = {
  /** Longest note text the assistant writes (the Notes screen itself allows 20,000). */
  maxContentChars: 2000,
} as const;

/**
 * A note the assistant saves. `meetingId` is the server's resolution of a meeting ref from the
 * meetings context (never an id the model chose); null when the note belongs to no meeting.
 */
export const aiNoteDraftSchema = z.object({
  title: z.string().min(1).max(AI_LIMITS.maxTitleChars),
  content: z.string().max(AI_NOTE_LIMITS.maxContentChars),
  category: z.enum(NOTE_ACTION_CATEGORIES),
  meetingId: meetingIdSchema.nullable(),
});
export type AiNoteDraft = z.infer<typeof aiNoteDraftSchema>;

/** Saved at once by the client (isAutoAppliedAction), with Undo instead of a confirm step. */
export const createNoteActionSchema = z.object({
  type: z.literal('create_note'),
  ...actionBase,
  note: aiNoteDraftSchema,
});

/** Read-only: show these notes (may be empty when nothing matched). */
export const listNotesActionSchema = z.object({
  type: z.literal('list_notes'),
  ...actionBase,
  noteIds: z.array(meetingIdSchema).max(AI_LIMITS.maxBulkMeetings),
});

export const aiActionSchema = z.discriminatedUnion('type', [
  createMeetingActionSchema,
  updateMeetingActionSchema,
  deleteMeetingActionSchema,
  shareMeetingActionSchema,
  bulkUpdateActionSchema,
  listActionSchema,
  createTaskActionSchema,
  updateTaskActionSchema,
  deleteTaskActionSchema,
  listTasksActionSchema,
  createNoteActionSchema,
  listNotesActionSchema,
]);
export type AiAction = z.infer<typeof aiActionSchema>;
export type CreateMeetingAction = z.infer<typeof createMeetingActionSchema>;
export type UpdateMeetingAction = z.infer<typeof updateMeetingActionSchema>;
export type DeleteMeetingAction = z.infer<typeof deleteMeetingActionSchema>;
export type ShareMeetingAction = z.infer<typeof shareMeetingActionSchema>;
export type BulkUpdateAction = z.infer<typeof bulkUpdateActionSchema>;
export type ListAction = z.infer<typeof listActionSchema>;
export type CreateTaskAction = z.infer<typeof createTaskActionSchema>;
export type UpdateTaskAction = z.infer<typeof updateTaskActionSchema>;
export type DeleteTaskAction = z.infer<typeof deleteTaskActionSchema>;
export type ListTasksAction = z.infer<typeof listTasksActionSchema>;
export type CreateNoteAction = z.infer<typeof createNoteActionSchema>;
export type ListNotesAction = z.infer<typeof listNotesActionSchema>;

/** Actions that change data (everything except the read-only lists). */
export function isMutatingAction(action: AiAction): boolean {
  return action.type !== 'list' && action.type !== 'list_tasks' && action.type !== 'list_notes';
}

/**
 * v8: changes the client applies at once, without a confirm step, offering Undo instead. Only a
 * new note: it never leaves the user's account and Undo removes it completely.
 */
export function isAutoAppliedAction(action: AiAction): boolean {
  return action.type === 'create_note';
}

// ---------------------------------------------------------------------------------------------
// Response
// ---------------------------------------------------------------------------------------------

export const assistantUsageSchema = z.object({
  /** Actions counted in the period, including this one. */
  used: z.number().int().min(0),
  limit: z.number().int().min(0),
  plan: planSchema,
  /** When the period ends (next UTC midnight for 'day', the window end, the next cycle start). */
  resetsAt: isoDateTimeSchema,
  /** The allowance described; absent on answers of older servers (then 'day'). */
  period: z.enum(USAGE_PERIODS).optional(),
  /** Free plan: the introductory allowance is over (window ended or total used); AI needs a subscription. */
  subscriptionRequired: z.boolean().optional(),
});
export type AssistantUsage = z.infer<typeof assistantUsageSchema>;

/** A8: longest request handed to Requests (= MATTER_LIMITS_CONTRACT.requestChars, defined later). */
export const START_REQUEST_MAX_CHARS = 2000;

export const assistantResponseSchema = z.object({
  /** Assistant text in the request language. No actions => `actions: []`. */
  reply: z.string().max(AI_LIMITS.maxReplyChars),
  actions: z.array(aiActionSchema).max(AI_LIMITS.maxActions),
  /** Quick-reply chips (e.g. follow-up suggestions), in the request language. */
  suggestions: z.array(z.string().min(1).max(AI_LIMITS.maxSuggestionChars)).max(AI_LIMITS.maxSuggestions),
  usage: assistantUsageSchema,
  /**
   * v4, optional: set only when the request carried `pendingActions` and the user's latest
   * message was plain consent to (or refusal of) them. The app confirms or rejects the pending
   * cards exactly as the on-screen buttons would. A response that proposes actions never
   * carries a resolution.
   */
  resolution: z.enum(PENDING_RESOLUTIONS).nullable().optional(),
  /**
   * A8, optional: set only when the request said `requestsEnabled` and the user asked the
   * assistant to contact someone or arrange something with another person. `text` is that
   * request for Requests; the app offers a button that opens it there and never sends anything
   * itself.
   */
  startRequest: z
    .object({ text: z.string().trim().min(1).max(START_REQUEST_MAX_CHARS) })
    .nullable()
    .optional(),
});
export type AssistantResponse = z.infer<typeof assistantResponseSchema>;

// ---------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------

export const ASSISTANT_ERROR_CODES = ['quota_exceeded', 'unauthenticated', 'invalid_request', 'upstream_error'] as const;
export type AssistantErrorCode = (typeof ASSISTANT_ERROR_CODES)[number];

/** Firebase HttpsError code the function throws for each assistant error. */
export const ASSISTANT_ERROR_HTTPS_CODES = {
  quota_exceeded: 'resource-exhausted',
  unauthenticated: 'unauthenticated',
  invalid_request: 'invalid-argument',
  upstream_error: 'unavailable',
} as const satisfies Record<AssistantErrorCode, string>;

/** `HttpsError.details` payload the function attaches to every assistant error. */
export const assistantErrorDetailsSchema = z.object({
  reason: z.enum(ASSISTANT_ERROR_CODES),
  /** Present for quota_exceeded. */
  usage: assistantUsageSchema.nullable(),
});
export type AssistantErrorDetails = z.infer<typeof assistantErrorDetailsSchema>;

/**
 * Maps a callable error code ("functions/resource-exhausted" on the client, or the bare
 * "resource-exhausted") to an assistant error code. Prefer `details.reason` when present.
 */
export function assistantErrorCodeFromFunctionsCode(code: string | null | undefined): AssistantErrorCode {
  const bare = (code ?? '').replace(/^functions\//, '');
  switch (bare) {
    case 'resource-exhausted':
      return 'quota_exceeded';
    case 'unauthenticated':
    case 'permission-denied':
      return 'unauthenticated';
    case 'invalid-argument':
    case 'failed-precondition':
    case 'out-of-range':
      return 'invalid_request';
    default:
      return 'upstream_error';
  }
}

// ---------------------------------------------------------------------------------------------
