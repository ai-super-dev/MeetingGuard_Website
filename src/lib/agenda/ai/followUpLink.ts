/*
 * Follow-up ideas and the debrief from other pages (W4). Kept apart from the
 * chat engine, so the calendar and the meeting details don't load it.
 *
 * - The computer notification "How did <meeting> go?" (server webAlertTick,
 *   5 minutes after a meeting ends) opens
 *   /app/calendar/?view=day&date=..&open={id}[&key={YYYY-MM-DD}]&followup=1;
 *   the calendar passes it on to the chat as ?followup={id}[&occurrence=..].
 * - "Debrief this meeting" opens the chat as ?debrief={id}.
 *
 * As on the phone, only a click on our own notification asks the assistant
 * by itself (the service worker leaves a short-lived mark, see public/sw.js);
 * a link opened any other way shows a "Get follow-up ideas" button instead,
 * so a link alone never spends an AI action.
 */

const MEETING_ID = /^[A-Za-z0-9_-]{1,128}$/;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

export const isMeetingId = (value: unknown): value is string => typeof value === "string" && MEETING_ID.test(value);

/** The follow-up link of the computer notification, read from the calendar's address. */
export function followUpFromCalendar(search: string): { meetingId: string; occurrence: string | null } | null {
  const q = new URLSearchParams(search);
  if (q.get("followup") !== "1") return null;
  const id = q.get("open");
  if (!isMeetingId(id)) return null;
  const key = q.get("key");
  return { meetingId: id, occurrence: key && DAY_KEY.test(key) ? key : null };
}

/** The chat's address for a follow-up or a debrief (without the language prefix). */
export function chatPathFor(what: { followUp: string; occurrence?: string | null } | { debrief: string }): string {
  if ("debrief" in what) return `/app/chat/?debrief=${encodeURIComponent(what.debrief)}`;
  return `/app/chat/?followup=${encodeURIComponent(what.followUp)}${what.occurrence ? `&occurrence=${what.occurrence}` : ""}`;
}

/** What the chat was opened for, from its own address. */
export function chatParams(search: string): { followUpMeetingId: string | null; occurrence: string | null; debriefMeetingId: string | null } {
  const q = new URLSearchParams(search);
  const followup = q.get("followup");
  const debrief = q.get("debrief");
  const occurrence = q.get("occurrence");
  return {
    followUpMeetingId: isMeetingId(followup) ? followup : null,
    occurrence: isMeetingId(followup) && occurrence && DAY_KEY.test(occurrence) ? occurrence : null,
    debriefMeetingId: isMeetingId(debrief) ? debrief : null,
  };
}

/** Where the service worker leaves the mark of a click on a follow-up notification. */
export const INTENT_CACHE = "mg-intent";
export const INTENT_KEY = "/__mg/followup-click";
/** A mark older than this is ignored (the click was not what opened this page). */
const INTENT_MAX_AGE_MS = 5 * 60_000;

/**
 * True once when this page was opened by a click on the follow-up
 * notification for `meetingId` (the mark is removed when read).
 */
export async function takeNotificationClick(meetingId: string): Promise<boolean> {
  try {
    if (typeof caches === "undefined") return false;
    const cache = await caches.open(INTENT_CACHE);
    const hit = await cache.match(INTENT_KEY);
    if (!hit) return false;
    await cache.delete(INTENT_KEY);
    const mark = (await hit.json()) as { url?: unknown; at?: unknown };
    if (typeof mark.url !== "string" || typeof mark.at !== "number" || Date.now() - mark.at > INTENT_MAX_AGE_MS) return false;
    return new URL(mark.url, "https://x").searchParams.get("open") === meetingId;
  } catch {
    return false;
  }
}

/**
 * When a meeting can be debriefed (as the app's canDebrief): it has ended, or
 * it is a series whose first occurrence has started. Never a cancelled one.
 */
export function canDebrief(meeting: { startAt: string; durationMinutes: number; status: string; recurrence: unknown }, now: number): boolean {
  if (meeting.status === "cancelled" || !now) return false;
  const start = Date.parse(meeting.startAt);
  if (Number.isNaN(start)) return false;
  if (meeting.recurrence) return start <= now;
  return start + meeting.durationMinutes * 60_000 <= now;
}
