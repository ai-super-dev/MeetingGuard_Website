/*
 * Plans. The web reads the same entitlement record as the app and works out
 * the plan the same way. Plans differ in AI actions and in Requests (the
 * executive assistant): meetings, tasks, alerts and calendars are in every
 * plan. The cards follow the app's Plans screen (1.8.0). On the web a plan is
 * bought on the payment page (pay.meetingguard.ai, sold by Paddle), opened by
 * the Plans button (./billing.ts); on phones in the stores.
 */

import type { Entitlement, Plan } from "./types";

/**
 * AI actions per month on the paid plans, set by the server (the app's
 * AI_ALLOWANCES in src/core/aiContract.ts). Free has an introductory allowance
 * instead: 10 actions in the first 7 days, up to 3 a day, then
 * FREE_ACTIONS_PER_MONTH a month (its own text).
 */
export const MONTHLY_AI_ACTIONS: Record<Exclude<Plan, "free">, number> = { pro: 100, premium: 400, assistant: 400 };
export const FREE_ACTIONS_PER_MONTH = 10;

/**
 * Requests, assistant emails and read-aloud voice minutes a month (the app's
 * MATTER_PLAN_ALLOWANCES). Free's Requests are for its first 7 days.
 */
export const REQUEST_ALLOWANCES: Record<Plan, { requests: number; emails: number; voiceMinutes: number }> = {
  free: { requests: 2, emails: 20, voiceMinutes: 10 },
  pro: { requests: 0, emails: 0, voiceMinutes: 0 },
  premium: { requests: 3, emails: 30, voiceMinutes: 10 },
  assistant: { requests: 25, emails: 250, voiceMinutes: 60 },
};
/** The extra Requests pack (the app's REQUEST_PACK). */
export const REQUEST_PACK = 10;

export type Cycle = "monthly" | "yearly";

/** The app's catalog in US dollars (src/services/billing.ts, 1.8.0): yearly is 2 months free, about 17% off. */
export const PRICES: Record<Exclude<Plan, "free">, Record<Cycle, number>> = {
  pro: { monthly: 7.99, yearly: 79.99 },
  premium: { monthly: 14.99, yearly: 149.99 },
  assistant: { monthly: 19.99, yearly: 199.99 },
};
export const ANNUAL_DISCOUNT_PERCENT = 17;
/** The plan the app marks as most popular. */
export const POPULAR: Plan = "pro";

/** "$7.99", "$0". */
export const formatUsd = (amount: number) => `$${amount.toFixed(2).replace(/\.00$/, "")}`;

/** The plan in effect: expired, revoked or past its end means Free. */
export function effectivePlan(e: Entitlement, now: number): Plan {
  if (e.status === "expired" || e.status === "revoked") return "free";
  if (e.expiresAt !== null && Date.parse(e.expiresAt) <= now) return "free";
  return e.plan;
}

/** A plan given by an admin has no store subscription to manage. */
export const hasStoreSubscription = (e: Entitlement) => e.source !== "admin" && e.source !== "manual" && e.source !== "default";

/** Where a subscriber manages their plan (the record doesn't say which store, so both are offered). */
export const MANAGE_URL = {
  google_play: "https://play.google.com/store/account/subscriptions",
  app_store: "https://apps.apple.com/account/subscriptions",
} as const;
