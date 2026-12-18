/*
 * Reading and writing the app's documents: the same rules as the app's
 * src/core/types.ts (buildMeeting, applyMeetingPatch, tombstoneMeeting,
 * buildTask, applyTaskPatch and their parsers). Pure. Every write sends the
 * whole document, as the app does, so fields the web never shows stay intact.
 */

import { dayKey, isDayKey, isTimeKey, isValidZone, timeKey } from "./time";
import type { Entitlement, ExternalRefs, Meeting, MeetingInput, MeetingPatch, MeetingSource, Note, NoteCategory, NoteInput, Participant, Plan, Preferences, RecurrenceRule, Task, TaskInput, TaskPatch } from "./types";

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const SOURCES: MeetingSource[] = ["manual", "ai_chat", "whatsapp", "google", "device", "outlook"];

/** Left out of a document while empty, as the app stores them. */
const SPARSE_EXTERNAL = ["outlookEventId", "outlookCalendarId", "outlookChangeKey", "outlookUpdatedAt", "zoomMeetingId"];
const EMPTY_EXTERNAL: ExternalRefs = { googleEventId: null, googleCalendarId: null, googleEtag: null, googleUpdatedAt: null, deviceEventId: null, deviceCalendarId: null, outlookEventId: null, outlookCalendarId: null, outlookChangeKey: null, outlookUpdatedAt: null, zoomMeetingId: null };
const SPARSE_MEETING = ["recurrence", "recurrenceOverrides", "seriesId", "travelMinutes"] as const;
/** The app's limit for a travel time (its travelMinutesSchema): whole minutes, 0 to 240. */
export const MAX_TRAVEL_MINUTES = 240;
export const isTravelMinutes = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_TRAVEL_MINUTES;

export const DEFAULT_MEETING_MINUTES = 60;
export const MAX_MEETING_MINUTES = 20_160;

const TOMBSTONE_TITLE = "Deleted meeting";

type Raw = Record<string, unknown>;

const isIso = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const nullable = (v: unknown) => (typeof v === "string" ? v : null);

/** A time later than `previous`, so a write always counts as the newest one. */
export function nextTimestamp(now: number, previous?: string | null) {
  const before = previous ? Date.parse(previous) : 0;
  return new Date(Math.max(now, before + 1)).toISOString();
}

function normalizeParticipants(list: Participant[] | undefined): Participant[] {
  const byEmail = new Map<string, Participant>();
  for (const p of list ?? []) {
    const email = p.email.trim().toLowerCase();
    if (!byEmail.has(email)) byEmail.set(email, { email, name: p.name?.trim() || null, status: p.status ?? null });
  }
  return [...byEmail.values()];
}

export const normalizeAlertTimes = (times: number[]) => [...new Set(times)].sort((a, b) => b - a);

/* ---------- Meetings ---------- */

export function buildMeeting(input: MeetingInput, ctx: { id: string; userId: string; now: string; timezone: string; language: "en" | "es" }): Meeting {
  const timezone = input.timezone ?? ctx.timezone;
  const startAt = new Date(input.startAt).toISOString();
  const start = new Date(startAt);
  const recurrence = input.recurrence ?? null;
  return {
    id: ctx.id,
    userId: ctx.userId,
    title: input.title.trim(),
    description: input.description ?? "",
    startAt,
    durationMinutes: input.durationMinutes ?? DEFAULT_MEETING_MINUTES,
    timezone,
    allDay: input.allDay ?? false,
    date: dayKey(start, timezone),
    time: timeKey(start, timezone),
    location: input.location ?? null,
    conference: input.conference ?? null,
    participants: normalizeParticipants(input.participants),
    source: input.source ?? "manual",
    confidence: input.confidence ?? null,
    language: input.language ?? ctx.language,
    preparationTips: input.preparationTips ?? [],
    customAlertTimes: input.customAlertTimes ? normalizeAlertTimes(input.customAlertTimes) : null,
    alertIntensity: input.alertIntensity ?? null,
    travelMinutes: input.travelMinutes ?? null,
    notes: input.notes ?? null,
    status: input.status ?? "scheduled",
    external: { ...EMPTY_EXTERNAL },
    recurrence,
    recurrenceOverrides: recurrence ? (input.recurrenceOverrides ?? null) : null,
    seriesId: recurrence ? ctx.id : null,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    deletedAt: null,
  };
}

export function applyMeetingPatch(m: Meeting, patch: MeetingPatch, now: string): Meeting {
  const timezone = patch.timezone ?? m.timezone;
  const startAt = patch.startAt !== undefined ? new Date(patch.startAt).toISOString() : m.startAt;
  const start = new Date(startAt);
  const next: Meeting = {
    ...m,
    ...patch,
    title: patch.title?.trim() ?? m.title,
    startAt,
    timezone,
    date: dayKey(start, timezone),
    time: timeKey(start, timezone),
    participants: patch.participants ? normalizeParticipants(patch.participants) : m.participants,
    customAlertTimes: patch.customAlertTimes === undefined ? m.customAlertTimes : patch.customAlertTimes && normalizeAlertTimes(patch.customAlertTimes),
    updatedAt: now,
  };
  if (next.recurrence === null) next.recurrenceOverrides = null;
  else if (m.recurrence === null && next.seriesId === null) next.seriesId = m.id;
  return next;
}

/** A deleted meeting keeps only what sync needs; its content is removed. */
export function tombstoneMeeting(m: Meeting, now: string): Meeting {
  return {
    ...m,
    title: TOMBSTONE_TITLE,
    description: "",
    location: null,
    conference: null,
    participants: [],
    preparationTips: [],
    customAlertTimes: null,
    alertIntensity: null,
    travelMinutes: null,
    notes: null,
    confidence: null,
    recurrence: null,
    recurrenceOverrides: null,
    deletedAt: now,
    updatedAt: now,
  };
}

/** The stored document: no id, and the newer fields left out while empty. */
export function meetingToDoc(m: Meeting): Raw {
  const out: Raw = { ...m, external: { ...m.external } };
  delete out.id;
  // the store writes pushPending itself on every save
  delete out.pushPending;
  for (const key of SPARSE_MEETING) if (out[key] === null) delete out[key];
  const external = out.external as ExternalRefs;
  for (const key of SPARSE_EXTERNAL) if (external[key] === null) delete external[key];
  return out;
}

function parseRule(raw: unknown): RecurrenceRule | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Raw;
  if (r.freq !== "daily" && r.freq !== "weekly" && r.freq !== "monthly") return null;
  return {
    freq: r.freq,
    interval: typeof r.interval === "number" ? r.interval : 1,
    byWeekday: Array.isArray(r.byWeekday) && r.byWeekday.length ? (r.byWeekday as RecurrenceRule["byWeekday"]) : null,
    byMonthDay: typeof r.byMonthDay === "number" ? r.byMonthDay : null,
    until: isIso(r.until) ? r.until : null,
    count: typeof r.count === "number" ? r.count : null,
  };
}

/** A stored meeting, or null when the document isn't a valid meeting (it is skipped, as in the app). */
export function parseMeeting(id: string, raw: Raw): Meeting | null {
  if (!ID.test(id) || typeof raw.title !== "string" || !raw.title || !isIso(raw.startAt) || typeof raw.timezone !== "string") return null;
  if (!SOURCES.includes(raw.source as MeetingSource) || !isIso(raw.createdAt) || !isIso(raw.updatedAt)) return null;
  const start = new Date(raw.startAt);
  const zone = isValidZone(raw.timezone) ? raw.timezone : "UTC";
  const recurrence = parseRule(raw.recurrence);
  return {
    id,
    userId: str(raw.userId),
    title: raw.title,
    description: str(raw.description),
    startAt: raw.startAt,
    durationMinutes: typeof raw.durationMinutes === "number" ? raw.durationMinutes : DEFAULT_MEETING_MINUTES,
    timezone: raw.timezone,
    allDay: raw.allDay === true,
    date: dayKey(start, zone),
    time: timeKey(start, zone),
    location: (raw.location as Meeting["location"]) ?? null,
    conference: (raw.conference as Meeting["conference"]) ?? null,
    participants: Array.isArray(raw.participants) ? (raw.participants as Participant[]) : [],
    source: raw.source as MeetingSource,
    confidence: typeof raw.confidence === "number" ? raw.confidence : null,
    language: raw.language === "es" ? "es" : "en",
    preparationTips: Array.isArray(raw.preparationTips) ? (raw.preparationTips as string[]) : [],
    customAlertTimes: Array.isArray(raw.customAlertTimes) ? (raw.customAlertTimes as number[]) : null,
    alertIntensity: (raw.alertIntensity as Meeting["alertIntensity"]) ?? null,
    // kept, so a save on the website doesn't remove the app's "time to leave" reminder
    travelMinutes: isTravelMinutes(raw.travelMinutes) ? raw.travelMinutes : null,
    notes: nullable(raw.notes),
    status: raw.status === "cancelled" ? "cancelled" : "scheduled",
    external: { ...EMPTY_EXTERNAL, ...((raw.external as ExternalRefs) ?? {}) },
    recurrence,
    recurrenceOverrides: recurrence ? ((raw.recurrenceOverrides as Meeting["recurrenceOverrides"]) ?? null) : null,
    seriesId: nullable(raw.seriesId),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: nullable(raw.deletedAt),
    pushPending: raw.pushPending === true,
  };
}

/* ---------- Tasks ---------- */

/** A time needs a date, and a reminder needs a time. */
function normalizeDue(t: Pick<Task, "dueDate" | "dueTime" | "reminderMinutesBefore">) {
  const dueTime = t.dueDate === null ? null : t.dueTime;
  return { dueDate: t.dueDate, dueTime, reminderMinutesBefore: dueTime === null ? null : t.reminderMinutesBefore };
}

export function buildTask(input: TaskInput, ctx: { id: string; userId: string; now: string; timezone: string }): Task {
  return {
    id: ctx.id,
    userId: ctx.userId,
    title: input.title.trim(),
    description: input.description ?? "",
    timezone: input.timezone ?? ctx.timezone,
    ...normalizeDue({ dueDate: input.dueDate ?? null, dueTime: input.dueTime ?? null, reminderMinutesBefore: input.reminderMinutesBefore ?? null }),
    status: "open",
    meetingId: input.meetingId ?? null,
    people: input.people ?? [],
    completedAt: null,
    createdAt: ctx.now,
    updatedAt: ctx.now,
  };
}

export function applyTaskPatch(t: Task, patch: TaskPatch, now: string): Task {
  const status = patch.status ?? t.status;
  return {
    ...t,
    title: patch.title?.trim() ?? t.title,
    description: patch.description ?? t.description,
    timezone: patch.timezone ?? t.timezone,
    ...normalizeDue({
      dueDate: patch.dueDate !== undefined ? patch.dueDate : t.dueDate,
      dueTime: patch.dueTime !== undefined ? patch.dueTime : t.dueTime,
      reminderMinutesBefore: patch.reminderMinutesBefore !== undefined ? patch.reminderMinutesBefore : t.reminderMinutesBefore,
    }),
    status,
    meetingId: patch.meetingId !== undefined ? patch.meetingId : t.meetingId,
    people: patch.people ?? t.people,
    completedAt: status === "done" ? (t.status === "done" ? t.completedAt : now) : null,
    updatedAt: now,
  };
}

/** The stored document: no id; the app's own fields (source, external) go back exactly as they were read. */
export function taskToDoc(t: Task): Raw {
  const out: Raw = { ...t };
  delete out.id;
  if (out.source === undefined) delete out.source;
  if (out.external === undefined) delete out.external;
  // the store writes pushPending itself on every save
  delete out.pushPending;
  return out;
}

export function parseTask(id: string, raw: Raw): Task | null {
  if (!ID.test(id) || typeof raw.title !== "string" || !raw.title || !isIso(raw.createdAt) || !isIso(raw.updatedAt)) return null;
  const dueDate = typeof raw.dueDate === "string" && isDayKey(raw.dueDate) ? raw.dueDate : null;
  const dueTime = typeof raw.dueTime === "string" && isTimeKey(raw.dueTime) ? raw.dueTime : null;
  const status = raw.status === "done" ? "done" : "open";
  return {
    id,
    userId: str(raw.userId),
    title: raw.title,
    description: str(raw.description),
    timezone: str(raw.timezone, "UTC"),
    ...normalizeDue({ dueDate, dueTime, reminderMinutesBefore: typeof raw.reminderMinutesBefore === "number" ? raw.reminderMinutesBefore : null }),
    status,
    meetingId: nullable(raw.meetingId),
    people: Array.isArray(raw.people) ? (raw.people as Task["people"]) : [],
    completedAt: status === "done" ? (isIso(raw.completedAt) ? raw.completedAt : raw.updatedAt) : null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    // kept untouched, so a save on the website doesn't cut the To Do or Google Tasks link
    ...(typeof raw.source === "string" ? { source: raw.source } : {}),
    ...(raw.external && typeof raw.external === "object" && !Array.isArray(raw.external) ? { external: raw.external as Record<string, unknown> } : {}),
    pushPending: raw.pushPending === true,
  };
}

/* ---------- Notes ---------- */

export const NOTE_CATEGORIES: NoteCategory[] = ["general", "work", "ideas", "personal"];
export const NOTE_TITLE_MAX = 200;
export const NOTE_CONTENT_MAX = 20_000;

export function buildNote(input: NoteInput, ctx: { id: string; userId: string; now: string }): Note {
  return { id: ctx.id, userId: ctx.userId, ...input, title: input.title.trim(), createdAt: ctx.now, updatedAt: ctx.now };
}

/** The stored document, without the id. */
export function noteToDoc(n: Note): Raw {
  const out: Raw = { ...n };
  delete out.id;
  return out;
}

/** A stored note, or null when the document isn't a valid note (skipped, as in the app). */
export function parseNote(id: string, raw: Raw): Note | null {
  if (!ID.test(id) || typeof raw.title !== "string" || !raw.title || !isIso(raw.createdAt) || !isIso(raw.updatedAt)) return null;
  return {
    id,
    userId: str(raw.userId),
    title: raw.title,
    content: str(raw.content),
    category: NOTE_CATEGORIES.includes(raw.category as NoteCategory) ? (raw.category as NoteCategory) : "general",
    meetingId: typeof raw.meetingId === "string" && ID.test(raw.meetingId) ? raw.meetingId : null,
    pinned: raw.pinned === true,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

/* ---------- Plan and preferences ---------- */

export const FREE: Entitlement = { plan: "free", status: "active", expiresAt: null, source: "default", updatedAt: null };

/** A missing or unreadable record means Free. */
export function parseEntitlement(raw: Raw | null): Entitlement {
  if (!raw || !["free", "pro", "premium", "assistant"].includes(raw.plan as string) || !["active", "grace_period", "expired", "revoked"].includes(raw.status as string)) return FREE;
  return { plan: raw.plan as Plan, status: raw.status as Entitlement["status"], expiresAt: nullable(raw.expiresAt), source: str(raw.source, "default"), updatedAt: nullable(raw.updatedAt), startedAt: nullable(raw.startedAt) };
}

// the app's defaults (src/core/types.ts DEFAULT_PREFERENCES)
export const DEFAULT_PREFERENCES: Preferences = {
  language: "en",
  alertEnabled: true,
  alertIntensity: "max",
  importedAlertIntensity: null,
  alertSoundType: "voice_and_sound",
  alertVolume: 0.8,
  vibrationEnabled: true,
  defaultAlertTimes: [15, 5, 0],
  snoozeMinutes: 5,
  defaultTravelMinutes: 0,
  followUpEnabled: true,
  briefingEnabled: false,
  briefingTime: "08:00",
  use24HourClock: null,
  googleCalendarSyncEnabled: false,
  deviceCalendarImportIds: [],
  deviceCalendarExportId: null,
  todoListId: null,
  todoListName: null,
  gtasksListId: null,
  gtasksListName: null,
  onboardingCompleted: null,
  updatedAt: null,
};

const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const isAlertMinutes = (v: unknown) => Array.isArray(v) && v.length > 0 && v.length <= 10 && v.every((x) => Number.isInteger(x) && x >= 0 && x <= 10080);

/** As the app reads it: field by field, so one unreadable field falls back alone. */
export function parsePreferences(raw: Raw | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  const d = DEFAULT_PREFERENCES;
  return {
    language: raw.language === "es" ? "es" : "en",
    alertEnabled: bool(raw.alertEnabled, d.alertEnabled),
    alertIntensity: raw.alertIntensity === "medium" || raw.alertIntensity === "light" ? raw.alertIntensity : "max",
    importedAlertIntensity: raw.importedAlertIntensity === "max" || raw.importedAlertIntensity === "medium" || raw.importedAlertIntensity === "light" ? raw.importedAlertIntensity : null,
    alertSoundType: raw.alertSoundType === "voice_only" || raw.alertSoundType === "sound_only" ? raw.alertSoundType : "voice_and_sound",
    alertVolume: typeof raw.alertVolume === "number" && raw.alertVolume >= 0 && raw.alertVolume <= 1 ? raw.alertVolume : d.alertVolume,
    vibrationEnabled: bool(raw.vibrationEnabled, d.vibrationEnabled),
    defaultAlertTimes: isAlertMinutes(raw.defaultAlertTimes) ? normalizeAlertTimes(raw.defaultAlertTimes as number[]) : d.defaultAlertTimes,
    snoozeMinutes: Number.isInteger(raw.snoozeMinutes) && (raw.snoozeMinutes as number) >= 1 && (raw.snoozeMinutes as number) <= 60 ? (raw.snoozeMinutes as number) : d.snoozeMinutes,
    defaultTravelMinutes: isTravelMinutes(raw.defaultTravelMinutes) ? raw.defaultTravelMinutes : d.defaultTravelMinutes,
    followUpEnabled: bool(raw.followUpEnabled, d.followUpEnabled),
    briefingEnabled: bool(raw.briefingEnabled, d.briefingEnabled),
    briefingTime: typeof raw.briefingTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.briefingTime) ? raw.briefingTime : d.briefingTime,
    use24HourClock: typeof raw.use24HourClock === "boolean" ? raw.use24HourClock : null,
    googleCalendarSyncEnabled: raw.googleCalendarSyncEnabled === true,
    deviceCalendarImportIds: Array.isArray(raw.deviceCalendarImportIds) ? (raw.deviceCalendarImportIds as string[]) : [],
    deviceCalendarExportId: nullable(raw.deviceCalendarExportId),
    todoListId: nullable(raw.todoListId),
    todoListName: nullable(raw.todoListName),
    gtasksListId: nullable(raw.gtasksListId),
    gtasksListName: nullable(raw.gtasksListName),
    onboardingCompleted: typeof raw.onboardingCompleted === "boolean" ? raw.onboardingCompleted : null,
    updatedAt: nullable(raw.updatedAt),
  };
}

/**
 * Whether the app has run on a phone with this account. The app writes the
 * whole settings record the first time it starts with an account; the
 * website only ever changes a few settings in it. So a record holding the
 * fields only the app writes means the app was used; no record, or one with
 * only the website's few settings (older website versions created it), means
 * it wasn't.
 */
export function isAppPreferences(raw: Raw | null): boolean {
  if (!raw) return false;
  return ["language", "googleCalendarSyncEnabled", "deviceCalendarImportIds"].some((key) => key in raw);
}
