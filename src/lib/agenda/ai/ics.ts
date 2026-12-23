/*
 * A meeting as a calendar invitation file (.ics, RFC 5545), for the AI chat's
 * share card (W3): any calendar app opens it, and nothing is sent by the page.
 */
import type { Meeting } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");

/** UTC "20261224T110000Z". */
const utc = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

/** A local date "2026-12-24" as "20261224", plus `days`. */
function dateValue(day: string, days = 0) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

const text = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines longer than 75 bytes continue on the next line after a space (RFC 5545 3.1). */
function fold(line: string) {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let current = "";
  for (const ch of line) {
    if (bytes.encode(current + ch).length > (out.length ? 74 : 75)) {
      out.push(current);
      current = ch;
    } else current += ch;
  }
  out.push(current);
  return out.join("\r\n ");
}

function rrule(m: Meeting): string | null {
  const r = m.recurrence;
  if (!r) return null;
  const parts = [`FREQ=${r.freq.toUpperCase()}`, `INTERVAL=${r.interval}`];
  if (r.byWeekday?.length) parts.push(`BYDAY=${r.byWeekday.join(",")}`);
  if (r.byMonthDay) parts.push(`BYMONTHDAY=${r.byMonthDay}`);
  if (r.until) parts.push(`UNTIL=${utc(new Date(r.until))}`);
  else if (r.count) parts.push(`COUNT=${r.count}`);
  return `RRULE:${parts.join(";")}`;
}

/** The .ics text of one meeting (its series rule included; dates changed on their own are not). */
export function meetingIcs(m: Meeting, now: Date = new Date()): string {
  const start = new Date(m.startAt);
  const end = new Date(start.getTime() + m.durationMinutes * 60_000);
  const join = m.conference?.url ?? m.location?.virtualUrl ?? null;
  const description = [m.description.trim(), join ? join : ""].filter(Boolean).join("\n\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Meeting Guard AI//Web//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${m.id}@meetingguard`,
    `DTSTAMP:${utc(now)}`,
    ...(m.allDay ? [`DTSTART;VALUE=DATE:${dateValue(m.date)}`, `DTEND;VALUE=DATE:${dateValue(m.date, Math.max(1, Math.round(m.durationMinutes / 1440)))}`] : [`DTSTART:${utc(start)}`, `DTEND:${utc(end)}`]),
    `SUMMARY:${text(m.title)}`,
    ...(description ? [`DESCRIPTION:${text(description)}`] : []),
    ...(m.location?.address ? [`LOCATION:${text(m.location.address)}`] : []),
    ...(join ? [`URL:${join}`] : []),
    ...m.participants.map((p) => `ATTENDEE;${p.name ? `CN=${text(p.name).replace(/"/g, "")};` : ""}RSVP=TRUE:mailto:${p.email}`),
    ...(rrule(m) ? [rrule(m) as string] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Saves the invitation as a file in the browser's downloads. */
export function downloadIcs(m: Meeting) {
  const blob = new Blob([meetingIcs(m)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${m.title.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) || "meeting"}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
