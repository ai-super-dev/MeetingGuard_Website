/**
 * Ported from the app (src/services/ai/mapping.ts, v2): pure mapping between the chat's proposals
 * (contract.ts) and the website's records (../types). Every write still goes through the store's
 * builders (buildMeeting / applyMeetingPatch).
 */
import { dayKey } from "../time";
import type { Meeting, MeetingInput, MeetingPatch, Participant } from "../types";
import type { AiMeetingChanges, AiMeetingDraft, AiParticipant, ConferenceDetails } from "./contract";

const MINUTES_PER_DAY = 1440;
const MINUTE_MS = 60_000;

function participantsInput(list: readonly AiParticipant[], current?: Meeting | null): Participant[] {
  const statusByEmail = new Map((current?.participants ?? []).map((p) => [p.email.toLowerCase(), p.status]));
  return list.map((p) => ({ email: p.email, name: p.name, status: statusByEmail.get(p.email.toLowerCase()) ?? null }));
}

/** create_meeting draft to MeetingInput (source "ai_chat", confidence from the action). */
export function draftToCreateInput(draft: AiMeetingDraft, confidence: number): MeetingInput {
  return {
    title: draft.title,
    description: draft.description,
    startAt: draft.startAt,
    durationMinutes: draft.durationMinutes,
    timezone: draft.timezone,
    allDay: draft.allDay,
    location: draft.location,
    conference: draft.conference,
    participants: participantsInput(draft.participants),
    preparationTips: draft.preparationTips,
    customAlertTimes: draft.customAlertTimes,
    language: draft.language,
    source: "ai_chat",
    confidence,
    recurrence: draft.recurrence ?? null,
  };
}

/** update_meeting / bulk_update changes to MeetingPatch. Absent keys stay; known answer statuses stay. */
export function changesToPatch(changes: AiMeetingChanges, current?: Meeting | null): MeetingPatch {
  const patch: MeetingPatch = {};
  if (changes.title !== undefined) patch.title = changes.title;
  if (changes.description !== undefined) patch.description = changes.description;
  if (changes.startAt !== undefined) patch.startAt = changes.startAt;
  if (changes.durationMinutes !== undefined) patch.durationMinutes = changes.durationMinutes;
  if (changes.timezone !== undefined) patch.timezone = changes.timezone;
  if (changes.allDay !== undefined) patch.allDay = changes.allDay;
  if (changes.location !== undefined) patch.location = changes.location;
  if (changes.conference !== undefined) patch.conference = changes.conference;
  if (changes.participants !== undefined) patch.participants = participantsInput(changes.participants, current);
  if (changes.preparationTips !== undefined) patch.preparationTips = changes.preparationTips;
  if (changes.customAlertTimes !== undefined) patch.customAlertTimes = changes.customAlertTimes;
  if (changes.language !== undefined) patch.language = changes.language;
  // a rule, or null = stop repeating (applyMeetingPatch also clears the overrides with it)
  if (changes.recurrence !== undefined) patch.recurrence = changes.recurrence;
  return patch;
}

/** The occurrence-scope subset of an update's changes (contract OCCURRENCE_CHANGE_KEYS). */
export function occurrencePatchOf(changes: AiMeetingChanges): { startAt?: string; durationMinutes?: number; title?: string } {
  const patch: { startAt?: string; durationMinutes?: number; title?: string } = {};
  if (changes.startAt !== undefined) patch.startAt = new Date(changes.startAt).toISOString();
  if (changes.durationMinutes !== undefined) patch.durationMinutes = changes.durationMinutes;
  if (changes.title !== undefined) patch.title = changes.title;
  return patch;
}

/** A Google Meet conference without a URL means "create a real Meet link". */
export function wantsMeetLink(conference: ConferenceDetails | null | undefined): boolean {
  return conference !== null && conference !== undefined && conference.provider === "google_meet" && conference.url === null;
}

/** New start of a meeting moved by `shiftMinutes`; null when an all-day meeting would stop starting at midnight. */
export function shiftedStartAt(meeting: Pick<Meeting, "startAt" | "allDay">, shiftMinutes: number): string | null {
  if (meeting.allDay && shiftMinutes % MINUTES_PER_DAY !== 0) return null;
  return new Date(Date.parse(meeting.startAt) + shiftMinutes * MINUTE_MS).toISOString();
}

export interface TimeWindow {
  startAt: string;
  durationMinutes: number;
  allDay: boolean;
}

/** The meeting's time window after applying `changes` (for the overlap and past checks). */
export function windowAfterChanges(meeting: Pick<Meeting, "startAt" | "durationMinutes" | "allDay">, changes: AiMeetingChanges | null): TimeWindow {
  return {
    startAt: changes?.startAt !== undefined ? new Date(changes.startAt).toISOString() : meeting.startAt,
    durationMinutes: changes?.durationMinutes ?? meeting.durationMinutes,
    allDay: changes?.allDay ?? meeting.allDay,
  };
}

export function windowOfDraft(draft: AiMeetingDraft): TimeWindow {
  return { startAt: new Date(draft.startAt).toISOString(), durationMinutes: draft.durationMinutes, allDay: draft.allDay };
}

function windowBounds(window: TimeWindow): [number, number] {
  const start = Date.parse(window.startAt);
  return [start, start + window.durationMinutes * MINUTE_MS];
}

/** true when the window already started before `now` (all-day: when it already ended). */
export function isInPast(window: TimeWindow, now: Date): boolean {
  const [start, end] = windowBounds(window);
  return window.allDay ? end <= now.getTime() : start < now.getTime();
}

/**
 * Active, scheduled, timed meetings that overlap `window` (all-day meetings never count as
 * conflicts). `excludeIds` = the meetings being changed.
 */
export function findOverlaps(window: TimeWindow, meetings: readonly Meeting[], excludeIds: readonly string[] = []): Meeting[] {
  if (window.allDay) return [];
  const [start, end] = windowBounds(window);
  const excluded = new Set(excludeIds);
  return meetings.filter((m) => {
    if (excluded.has(m.id) || m.deletedAt !== null || m.status !== "scheduled" || m.allDay) return false;
    const [otherStart, otherEnd] = windowBounds(m);
    return otherStart < end && start < otherEnd;
  });
}

/** Local calendar date of a draft (needed to show all-day drafts). */
export function draftLocalDate(draft: Pick<AiMeetingDraft, "startAt" | "timezone">): string {
  return dayKey(new Date(draft.startAt), draft.timezone);
}
