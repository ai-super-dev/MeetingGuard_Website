/*
 * The Insights page's numbers, the same as the app's src/screens/insights/meetingInsights.ts
 * (computePeriodInsights). They work on occurrences, so a series counts every date it has in the
 * period. Countable: scheduled (cancelled meetings never count). All-day meetings count as
 * meetings but add no time and never overlap. Weeks start on Sunday in English, Monday in
 * Spanish. No words here; they live in featuresI18n.ts.
 */

import { datesOf, findBackToBack, findOverlaps, weekStartOf } from "./dashboard";
import { joinUrl } from "./store";
import { addDays, weekday } from "./time";
import type { MeetingSource, Occurrence } from "./types";

export type InsightPeriod = "week" | "month";

export const SOURCES: readonly MeetingSource[] = ["manual", "ai_chat", "whatsapp", "google", "device", "outlook"];

export type DayLoad = { key: string; day: string | null; weekday: number; count: number; minutes: number };
export type Pair = { first: Occurrence; second: Occurrence };

export type PeriodInsights = {
  period: InsightPeriod;
  days: string[];
  count: number;
  allDayCount: number;
  totalMinutes: number;
  averageMinutes: number | null;
  load: DayLoad[];
  busiest: { day: string; count: number; minutes: number } | null;
  sources: { source: MeetingSource; count: number }[];
  overlaps: Pair[];
  backToBack: Pair[];
  missingPlace: Occurrence[];
  withTips: Occurrence[];
};

/** Every date of the week or month `today` is in. */
export function periodDays(period: InsightPeriod, today: string, lang: "en" | "es"): string[] {
  if (period === "week") {
    const first = weekStartOf(today, lang);
    return Array.from({ length: 7 }, (_, i) => addDays(first, i));
  }
  const first = `${today.slice(0, 8)}01`;
  const days: string[] = [];
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) days.push(d);
  return days;
}

const minutesOf = (o: Occurrence) => (o.meeting.allDay ? 0 : Math.round((o.end.getTime() - o.start.getTime()) / 60_000));
const hasPlace = (o: Occurrence) => joinUrl(o.meeting) !== null || !!o.meeting.location?.address?.trim();

export function periodInsights(occs: readonly Occurrence[], period: InsightPeriod, today: string, zone: string, now: number, lang: "en" | "es"): PeriodInsights {
  const days = periodDays(period, today, lang);
  const wanted = new Set(days);
  const inPeriod = occs
    .filter((o) => o.meeting.status === "scheduled" && datesOf(o, zone).some((d) => wanted.has(d)))
    .sort((a, b) => a.start.getTime() - b.start.getTime() || Number(b.meeting.allDay) - Number(a.meeting.allDay));
  const timed = inPeriod.filter((o) => !o.meeting.allDay);
  const totalMinutes = timed.reduce((sum, o) => sum + minutesOf(o), 0);

  const byDay = new Map(days.map((d) => [d, { count: 0, minutes: 0 }]));
  for (const o of inPeriod) {
    for (const d of datesOf(o, zone)) {
      const entry = byDay.get(d);
      if (!entry) continue;
      entry.count += 1;
      entry.minutes += minutesOf(o);
    }
  }

  let load: DayLoad[];
  if (period === "week") {
    load = days.map((d) => ({ key: d, day: d, weekday: weekday(d), ...(byDay.get(d) ?? { count: 0, minutes: 0 }) }));
  } else {
    const startsOn = lang === "es" ? 1 : 0;
    load = Array.from({ length: 7 }, (_, i) => {
      const w = (startsOn + i) % 7;
      return { key: `weekday-${w}`, day: null, weekday: w, count: 0, minutes: 0 };
    });
    for (const [d, l] of byDay) {
      const entry = load.find((x) => x.weekday === weekday(d));
      if (entry) {
        entry.count += l.count;
        entry.minutes += l.minutes;
      }
    }
  }

  let busiest: PeriodInsights["busiest"] = null;
  for (const d of days) {
    const l = byDay.get(d);
    if (!l || l.count === 0) continue;
    if (!busiest || l.minutes > busiest.minutes || (l.minutes === busiest.minutes && l.count > busiest.count)) busiest = { day: d, ...l };
  }

  const sources = SOURCES.map((source) => ({ source, count: inPeriod.filter((o) => o.meeting.source === source).length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  const open = inPeriod.filter((o) => o.meeting.allDay || o.end.getTime() > now);
  return {
    period,
    days,
    count: inPeriod.length,
    allDayCount: inPeriod.length - timed.length,
    totalMinutes,
    averageMinutes: timed.length ? Math.round(totalMinutes / timed.length) : null,
    load,
    busiest,
    sources,
    overlaps: findOverlaps(inPeriod),
    backToBack: findBackToBack(inPeriod),
    missingPlace: open.filter((o) => !o.meeting.allDay && !hasPlace(o)),
    withTips: open.filter((o) => o.meeting.preparationTips.length > 0),
  };
}

/** How long a day's bar is, against the longest (by time; by count when there is no time). */
export function loadFraction(day: DayLoad, all: readonly DayLoad[]) {
  const most = Math.max(0, ...all.map((d) => d.minutes));
  if (most > 0) return day.minutes / most;
  const mostCount = Math.max(0, ...all.map((d) => d.count));
  return mostCount > 0 ? day.count / mostCount : 0;
}
