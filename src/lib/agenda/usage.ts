/*
 * The AI actions meter of Profile: what the server's allowance (functions/src/assistant/quota.ts,
 * AI_ALLOWANCES) says for this account now, from its own counters (usage/{uid} and the UTC-day
 * counter usage/{uid}/days/{yyyy-mm-dd}, both readable by the owner). The same allowance counts on
 * the phone, the website and WhatsApp. Pure; no words here.
 *
 * - Free: 7 days from the first AI action, 10 actions in total, at most 3 a UTC day; after the
 *   window, 10 a UTC calendar month.
 * - Pro: 100 a month; Premium and Assistant: 400. The month renews on the monthly anniversary of
 *   the subscription start (a UTC calendar month when the start is unknown).
 */

import { FREE_ACTIONS_PER_MONTH, MONTHLY_AI_ACTIONS } from "./plans";
import type { Plan } from "./types";

const DAY_MS = 86_400_000;
export const FREE_WINDOW_DAYS = 7;
export const FREE_TOTAL = 10;
export const FREE_PER_DAY = 3;

export type UsageCounters = { introStartedAt: string | null; introUsed: number; cycleKey: string | null; cycleUsed: number; today: number };

export type Meter =
  | { kind: "notStarted"; used: 0; limit: number }
  | { kind: "window"; used: number; limit: number; today: number; perDay: number; endsAt: string }
  | { kind: "month"; used: number; limit: number; renewsAt: string };

const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : 0);
const iso = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null);

export function readCounters(root: Record<string, unknown> | null, day: Record<string, unknown> | null): UsageCounters {
  return { introStartedAt: iso(root?.introStartedAt), introUsed: count(root?.introUsed), cycleKey: iso(root?.cycleKey), cycleUsed: count(root?.cycleUsed), today: count(day?.count) };
}

/** The UTC day of the server's day counter. */
export const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);

function withDay(year: number, month: number, day: number, t: Date) {
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Date.UTC(year, month, Math.min(day, days), t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds());
}

/** The monthly cycle containing `now`, as the server's paidCycle. */
export function paidCycle(startedAt: string | null | undefined, now: number): { start: number; end: number } {
  const started = startedAt ? Date.parse(startedAt) : NaN;
  const n = new Date(now);
  if (!Number.isFinite(started) || started > now) return { start: Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1), end: Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1) };
  const s = new Date(started);
  const day = s.getUTCDate();
  let year = n.getUTCFullYear();
  let month = n.getUTCMonth();
  let start = withDay(year, month, day, s);
  while (start > now) {
    month -= 1;
    if (month < 0) {
      month = 11;
      year -= 1;
    }
    start = withDay(year, month, day, s);
  }
  const end = month === 11 ? withDay(year + 1, 0, day, s) : withDay(year, month + 1, day, s);
  return { start: Math.max(start, started), end };
}

const usedInCycle = (c: UsageCounters, start: number) => (c.cycleKey !== null && Date.parse(c.cycleKey) === start ? c.cycleUsed : 0);

export function meterOf(plan: Plan, startedAt: string | null | undefined, c: UsageCounters, now: number): Meter {
  if (plan !== "free") {
    const cycle = paidCycle(startedAt, now);
    return { kind: "month", used: usedInCycle(c, cycle.start), limit: MONTHLY_AI_ACTIONS[plan], renewsAt: new Date(cycle.end).toISOString() };
  }
  if (!c.introStartedAt) return { kind: "notStarted", used: 0, limit: FREE_TOTAL };
  const windowEnd = Date.parse(c.introStartedAt) + FREE_WINDOW_DAYS * DAY_MS;
  if (now < windowEnd) return { kind: "window", used: Math.min(c.introUsed, FREE_TOTAL), limit: FREE_TOTAL, today: Math.min(c.today, FREE_PER_DAY), perDay: FREE_PER_DAY, endsAt: new Date(windowEnd).toISOString() };
  const cycle = paidCycle(null, now);
  return { kind: "month", used: usedInCycle(c, cycle.start), limit: FREE_ACTIONS_PER_MONTH, renewsAt: new Date(cycle.end).toISOString() };
}
