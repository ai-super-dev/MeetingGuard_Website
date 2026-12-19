/*
 * Meeting summaries (W2): the app's notetaker summaries on the website, through
 * the same server functions the phone uses (src/services/summaries in the app):
 *
 * - summaryStatus: whether summaries are on for this account, the private
 *   address, the mailboxes, Gmail codes and the activity counters.
 * - summaryAction: create or renew the address, save the mailboxes, file, move,
 *   keep, delete, disconnect. Its answer carries the new status.
 * - summaryRead: the inbox, filed recently, refused and per-meeting lists, and
 *   the full view of one summary (summaries are sealed on the server; the
 *   website never reads them from the database).
 * - fathomConnect: Connect Fathom (status, start, complete, sync, disconnect).
 * - summaryCommitments: suggested tasks from a filed or kept summary (get,
 *   prepare "as written" for free or with AI for 1 AI action, decide). The
 *   server creates the accepted tasks, so they reach the phone at once.
 *
 * Everything is kept in memory for this visit only and forgotten on sign-out.
 * Nothing from a summary is logged. Answers are checked before they are used,
 * like the app does with its contract (src/core/aiContract.ts).
 */

import { useSyncExternalStore } from "react";
import { LIVE } from "./config";

/* ---------- Contract values (the app's src/core/aiContract.ts) ---------- */

export const SUMMARY_LIMITS = { maxMailboxes: 5, maxSuggestions: 3, maxListItems: 100, maxTextChars: 100_000, maxSections: 40, maxItems: 400, maxTitleChars: 200, maxOwnerChars: 100, maxDecisionsPerCall: 30 } as const;
/** Days our email provider keeps each email ({providerDays} in the texts). */
export const PROVIDER_DAYS = 45;
/** A filed or kept summary is deleted this long after it arrived. */
export const FILED_KEEP_DAYS = 365;

const STATUSES = ["matched", "inbox", "kept", "refused"] as const;
const TIERS = ["vendor_verified", "user_forwarded"] as const;
export const INBOX_REASONS = ["old_summary", "not_addressed_to_you", "user_forwarded", "needs_confirmation", "ambiguous", "no_candidate", "weak", "no_date"] as const;
export const REFUSED_REASONS = ["too_large", "malformed", "could_not_verify_after_forwarding", "changed_after_sending", "sender_not_verified", "not_from_your_notetaker", "unreadable"] as const;
const SECTION_KINDS = ["preamble", "tldr", "summary", "updates", "decisions", "action_items", "next_steps", "waiting_on", "open_questions", "notes", "custom", "body"] as const;
const ITEM_FLAGS = ["possible_instruction", "has_link", "truncated"] as const;
const COMMITMENT_STATES = ["none", "preparing", "ready", "empty", "stale"] as const;
const COMMITMENT_FLAGS = ["possible_instruction", "has_link", "truncated", "payment_like", "suggested", "checklist", "owner_guess", "similar_added"] as const;
const PRESELECT_REASONS = ["old_summary", "not_addressed_to_you", "forwarded", "possible_instruction"] as const;
const OUTCOMES = ["added", "already_added", "dropped", "restored", "removed", "changed", "not_open"] as const;
export const FATHOM_RESULTS = ["connected", "cancelled", "error", "pending"] as const;
export const FATHOM_REASONS = ["expired", "not_allowed", "fathom_refused", "fathom_unavailable", "server_error"] as const;
const ERROR_REASONS = ["unauthenticated", "not_enabled", "not_allowed", "not_ready", "invalid_request", "not_found", "invalid_meeting", "rate_limited", "upstream_error", "quota_exceeded", "stale"] as const;

export type SummaryState = (typeof STATUSES)[number];
export type Tier = (typeof TIERS)[number];
export type InboxReason = (typeof INBOX_REASONS)[number];
export type RefusedReason = (typeof REFUSED_REASONS)[number];
export type SectionKind = (typeof SECTION_KINDS)[number];
export type ItemFlag = (typeof ITEM_FLAGS)[number];
export type ListView = "inbox" | "recent" | "refused" | "meeting";
export type CommitmentState = (typeof COMMITMENT_STATES)[number];
export type CommitmentFlag = (typeof COMMITMENT_FLAGS)[number];
export type PreselectReason = (typeof PRESELECT_REASONS)[number];
export type CommitmentMode = "ai" | "as_written";
export type Outcome = (typeof OUTCOMES)[number];
export type FathomReason = (typeof FATHOM_REASONS)[number];
export type ErrorReason = (typeof ERROR_REASONS)[number];

export type GmailRequest = { gmailAddress: string; code: string; receivedAt: string };
export type SummaryStatus = {
  enabled: boolean;
  allowed: boolean;
  ready: boolean;
  address: string | null;
  mailboxes: string[];
  gmailRequests: GmailRequest[];
  inboxCount: number;
  lastReceivedAt: string | null;
  lastRefused: { reason: RefusedReason; at: string; senderDomain: string | null } | null;
  refusedToday: { day: string; count: number; capped: boolean } | null;
  addressCreatedAt: string | null;
  notetakers: { name: string; sender: string }[];
};

export type MeetingSnapshot = { title: string; startAt: string; endAt: string; timezone: string };
export type Match = { meetingId: string; occurrenceDate: string | null; method: "auto" | "user"; meetingSnapshot: MeetingSnapshot };
export type Suggestion = { meetingId: string; occurrenceDate: string | null; title: string; startAt: string; score: number };
export type ListCommitments = { state: CommitmentState; open: number; accepted: number };

/** One row of a list (titles are the only text in it). */
export type SummaryRow = {
  summaryId: string;
  status: SummaryState;
  title: string | null;
  summaryDate: string | null;
  receivedAt: string;
  tier: Tier | null;
  recipientBound: boolean;
  fresh: boolean;
  inboxReason: InboxReason | null;
  refusedReason: RefusedReason | null;
  senderDomain: string | null;
  count: number | null;
  match: Match | null;
  suggestions: Suggestion[];
  commitments?: ListCommitments;
  notetaker: string | null;
};

export type SummaryItem = { id: string; text: string; start: number; end: number; checked: boolean | null; owner: string | null; dueText: string | null; flags: ItemFlag[] };
export type SummarySection = { id: string; kind: SectionKind; heading: string | null; derived: boolean; start: number; end: number; items: SummaryItem[] };
export type SummaryDetail = SummaryRow & {
  subject: string | null;
  titleLine: string | null;
  fromAddress: string | null;
  forwardedBy: string | null;
  text: string;
  sections: SummarySection[];
  truncated: boolean | null;
};

export type ListSnapshot = { view: ListView; meetingId: string | null; items: SummaryRow[]; hasMore: boolean };

/** The filing state after attach, detach or keep (summaryAction never returns content). */
type StateChange = { summaryId: string; status: SummaryState; inboxReason: InboxReason | null; match: Match | null };

export type FathomStatus = { available: boolean; connected: boolean; connectedAt: string | null; lastEventAt: string | null };

export type AiUsage = { used: number; limit: number; plan: string; resetsAt: string; subscriptionRequired: boolean };

export type CommitmentOwner = { name: string; isUser: boolean; guess: boolean };
export type CommitmentDue = { date: string; time: string | null; zone: string | null; quote: string | null; overdue: boolean };
export type CommitmentItem = {
  anchorId: string;
  number: number;
  anchorKind: "item" | "sentence";
  sectionKind: SectionKind;
  sectionHeading: string | null;
  quote: string;
  title: string;
  owner: CommitmentOwner | null;
  due: CommitmentDue | null;
  confidence: number | null;
  flags: CommitmentFlag[];
  preselected: boolean;
  status: "open" | "accepted" | "dropped";
  taskId: string | null;
  taskExists: boolean | null;
  via: "app" | "whatsapp" | null;
};
export type Commitments = {
  key: string;
  mode: CommitmentMode;
  preparedAt: string;
  preselect: { allowed: boolean; selectAll: boolean; reason: PreselectReason | null };
  origin: { meetingId: string | null; meetingTitle: string | null; occurrenceDate: string | null; localDate: string | null; tier: Tier; senderDomain: string | null; forwardedBy: string | null };
  truncated: boolean;
  meetingChanged: boolean;
  items: CommitmentItem[];
};
export type CommitmentDraft = { title: string; dueDate: string | null; dueTime: string | null; reminderMinutesBefore: number | null; owner: { name: string; isUser: boolean } | null };
export type CommitmentDecision =
  | { anchorId: string; decision: "accept"; draft: CommitmentDraft }
  | { anchorId: string; decision: "drop" | "restore" | "remove" };
export type DecisionResult = { anchorId: string; outcome: Outcome; taskId: string | null };
export type CommitmentsAnswer = { state: CommitmentState; commitments: Commitments | null; results: DecisionResult[]; usage: AiUsage | null };

/* ---------- Checking answers ---------- */

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const isObj = (v: unknown) => v !== null && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const text = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const int = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const strs = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === "string");
function oneOf<T extends string>(v: unknown, list: readonly T[]): T | null {
  return typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : null;
}
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const dayOrNull = (v: unknown): string | null => (typeof v === "string" && DAY_KEY.test(v) ? v : null);

class BadAnswer extends Error {}
function need<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new BadAnswer("bad answer");
  return v;
}

function toStatus(v: unknown): SummaryStatus {
  const r = obj(v);
  if (typeof r.enabled !== "boolean" || typeof r.allowed !== "boolean") throw new BadAnswer("bad status");
  const refused = isObj(r.lastRefused) ? obj(r.lastRefused) : null;
  const today = isObj(r.refusedToday) ? obj(r.refusedToday) : null;
  const reason = refused ? oneOf(refused.reason, REFUSED_REASONS) : null;
  return {
    enabled: r.enabled,
    allowed: r.allowed,
    ready: r.ready === true,
    address: str(r.address),
    mailboxes: strs(r.mailboxes).slice(0, SUMMARY_LIMITS.maxMailboxes),
    gmailRequests: arr(r.gmailRequests)
      .map(obj)
      .filter((g) => typeof g.gmailAddress === "string" && typeof g.code === "string")
      .map((g) => ({ gmailAddress: text(g.gmailAddress), code: text(g.code), receivedAt: text(g.receivedAt) })),
    inboxCount: Math.max(0, int(r.inboxCount)),
    lastReceivedAt: str(r.lastReceivedAt),
    lastRefused: refused && reason ? { reason, at: text(refused.at), senderDomain: str(refused.senderDomain) } : null,
    refusedToday: today ? { day: text(today.day), count: Math.max(1, int(today.count, 1)), capped: today.capped === true } : null,
    addressCreatedAt: str(r.addressCreatedAt),
    notetakers: arr(r.notetakers)
      .map(obj)
      .filter((n) => typeof n.name === "string" && typeof n.sender === "string")
      .map((n) => ({ name: text(n.name), sender: text(n.sender) })),
  };
}

/** What a build without the server, or an account without summaries, answers. */
export const DISABLED_STATUS: SummaryStatus = { enabled: false, allowed: false, ready: false, address: null, mailboxes: [], gmailRequests: [], inboxCount: 0, lastReceivedAt: null, lastRefused: null, refusedToday: null, addressCreatedAt: null, notetakers: [] };

/** Summaries are switched on and this account is in the pilot: only then is anything shown. */
export const summariesAvailable = (s: SummaryStatus | null | undefined) => !!s && s.enabled && s.allowed;

function toMatch(v: unknown): Match | null {
  if (!isObj(v)) return null;
  const r = obj(v);
  const snap = obj(r.meetingSnapshot);
  const meetingId = str(r.meetingId);
  if (!meetingId) return null;
  return {
    meetingId,
    occurrenceDate: dayOrNull(r.occurrenceDate),
    method: r.method === "user" ? "user" : "auto",
    meetingSnapshot: { title: text(snap.title), startAt: text(snap.startAt), endAt: text(snap.endAt), timezone: text(snap.timezone, "UTC") },
  };
}

function toCommitmentFacts(v: unknown): ListCommitments | undefined {
  if (!isObj(v)) return undefined;
  const r = obj(v);
  const state = oneOf(r.state, COMMITMENT_STATES);
  return state ? { state, open: Math.max(0, int(r.open)), accepted: Math.max(0, int(r.accepted)) } : undefined;
}

function toRow(v: unknown): SummaryRow {
  const r = obj(v);
  const commitments = toCommitmentFacts(r.commitments);
  return {
    summaryId: need(str(r.summaryId)),
    status: need(oneOf(r.status, STATUSES)),
    title: str(r.title),
    summaryDate: dayOrNull(r.summaryDate),
    receivedAt: text(r.receivedAt),
    tier: oneOf(r.tier, TIERS),
    recipientBound: r.recipientBound === true,
    fresh: r.fresh === true,
    inboxReason: oneOf(r.inboxReason, INBOX_REASONS),
    refusedReason: oneOf(r.refusedReason, REFUSED_REASONS),
    senderDomain: str(r.senderDomain),
    count: typeof r.count === "number" ? Math.max(1, int(r.count, 1)) : null,
    match: toMatch(r.match),
    suggestions: arr(r.suggestions)
      .map(obj)
      .filter((s) => typeof s.meetingId === "string")
      .map((s) => ({ meetingId: text(s.meetingId), occurrenceDate: dayOrNull(s.occurrenceDate), title: text(s.title), startAt: text(s.startAt), score: typeof s.score === "number" ? s.score : 0 }))
      .slice(0, SUMMARY_LIMITS.maxSuggestions),
    ...(commitments ? { commitments } : {}),
    notetaker: str(r.notetaker),
  };
}

function toDetail(v: unknown): SummaryDetail {
  const r = obj(v);
  const body = need(str(r.text));
  const length = body.length;
  const sections: SummarySection[] = arr(r.sections).map((sv) => {
    const s = obj(sv);
    const section: SummarySection = {
      id: need(str(s.id)),
      kind: oneOf(s.kind, SECTION_KINDS) ?? "custom",
      heading: str(s.heading),
      derived: s.derived === true,
      start: int(s.start),
      end: int(s.end),
      items: arr(s.items).map((iv) => {
        const i = obj(iv);
        return {
          id: need(str(i.id)),
          text: text(i.text),
          start: int(i.start),
          end: int(i.end),
          checked: typeof i.checked === "boolean" ? i.checked : null,
          owner: str(i.owner),
          dueText: str(i.dueText),
          flags: strs(i.flags).filter((f): f is ItemFlag => (ITEM_FLAGS as readonly string[]).includes(f)),
        };
      }),
    };
    // offsets inside the text and in order (the contract's refine)
    if (section.start > section.end || section.end > length) throw new BadAnswer("bad section");
    for (const item of section.items) if (item.start > item.end || item.end > length) throw new BadAnswer("bad item");
    return section;
  });
  return {
    ...toRow(r),
    subject: str(r.subject),
    titleLine: str(r.titleLine),
    fromAddress: str(r.fromAddress),
    forwardedBy: str(r.forwardedBy),
    text: body,
    sections,
    truncated: typeof r.truncated === "boolean" ? r.truncated : null,
  };
}

function toStateChange(v: unknown): StateChange | null {
  if (!isObj(v)) return null;
  const r = obj(v);
  return { summaryId: need(str(r.summaryId)), status: need(oneOf(r.status, STATUSES)), inboxReason: oneOf(r.inboxReason, INBOX_REASONS), match: toMatch(r.match) };
}

function toFathom(v: unknown): FathomStatus {
  const r = obj(v);
  return { available: r.available === true, connected: r.connected === true, connectedAt: str(r.connectedAt), lastEventAt: str(r.lastEventAt) };
}

function toUsage(v: unknown): AiUsage | null {
  if (!isObj(v)) return null;
  const r = obj(v);
  if (typeof r.used !== "number" || typeof r.limit !== "number") return null;
  return { used: int(r.used), limit: int(r.limit), plan: text(r.plan, "free"), resetsAt: text(r.resetsAt), subscriptionRequired: r.subscriptionRequired === true };
}

function toCommitments(v: unknown): Commitments | null {
  if (!isObj(v)) return null;
  const r = obj(v);
  const pre = obj(r.preselect);
  const origin = obj(r.origin);
  return {
    key: need(str(r.key)),
    mode: r.mode === "ai" ? "ai" : "as_written",
    preparedAt: text(r.preparedAt),
    preselect: { allowed: pre.allowed === true, selectAll: pre.selectAll === true, reason: oneOf(pre.reason, PRESELECT_REASONS) },
    origin: {
      meetingId: str(origin.meetingId),
      meetingTitle: str(origin.meetingTitle),
      occurrenceDate: dayOrNull(origin.occurrenceDate),
      localDate: dayOrNull(origin.localDate),
      tier: oneOf(origin.tier, TIERS) ?? "user_forwarded",
      senderDomain: str(origin.senderDomain),
      forwardedBy: str(origin.forwardedBy),
    },
    truncated: r.truncated === true,
    meetingChanged: r.meetingChanged === true,
    items: arr(r.items).map((iv) => {
      const i = obj(iv);
      const owner = isObj(i.owner) ? obj(i.owner) : null;
      const due = isObj(i.due) ? obj(i.due) : null;
      return {
        anchorId: need(str(i.anchorId)),
        number: int(i.number, 1),
        anchorKind: i.anchorKind === "sentence" ? "sentence" : "item",
        sectionKind: oneOf(i.sectionKind, SECTION_KINDS) ?? "body",
        sectionHeading: str(i.sectionHeading),
        quote: text(i.quote),
        title: need(str(i.title)),
        owner: owner && typeof owner.name === "string" ? { name: owner.name, isUser: owner.isUser === true, guess: owner.guess === true } : null,
        due: due && dayOrNull(due.date) ? { date: due.date as string, time: str(due.time), zone: str(due.zone), quote: str(due.quote), overdue: due.overdue === true } : null,
        confidence: typeof i.confidence === "number" ? int(i.confidence) : null,
        // unknown flags a later server adds are dropped, never a failed answer
        flags: [...new Set(strs(i.flags).filter((f): f is CommitmentFlag => (COMMITMENT_FLAGS as readonly string[]).includes(f)))],
        preselected: i.preselected === true,
        status: i.status === "accepted" ? "accepted" : i.status === "dropped" ? "dropped" : "open",
        taskId: str(i.taskId),
        taskExists: typeof i.taskExists === "boolean" ? i.taskExists : null,
        via: i.via === "whatsapp" ? "whatsapp" : i.via === "app" ? "app" : null,
      } satisfies CommitmentItem;
    }),
  };
}

function toCommitmentsAnswer(v: unknown, op: string): CommitmentsAnswer {
  const r = obj(v);
  if (r.op !== op) throw new BadAnswer("bad op");
  return {
    state: need(oneOf(r.state, COMMITMENT_STATES)),
    commitments: toCommitments(r.commitments),
    results: arr(r.results)
      .map(obj)
      .map((x) => ({ anchorId: need(str(x.anchorId)), outcome: need(oneOf(x.outcome, OUTCOMES)), taskId: str(x.taskId) })),
    usage: toUsage(r.usage),
  };
}

/* ---------- Errors ---------- */

/** A failed summary call: the server's reason (details.reason) when it sent one, else a transport code. */
export class SummaryError extends Error {
  constructor(
    readonly reason: ErrorReason | null,
    readonly code: "offline" | "timeout" | "unauthenticated" | "unknown",
    readonly usage: AiUsage | null = null,
    /** The polls gave up while another device still prepared the suggestions. */
    readonly stillPreparing = false,
  ) {
    super(reason ?? code);
  }
}

function toSummaryError(error: unknown): SummaryError {
  if (error instanceof SummaryError) return error;
  if (error instanceof BadAnswer) return new SummaryError(null, "unknown");
  const e = obj(error);
  const code = text(e.code);
  const message = text(e.message);
  const details = obj(e.details);
  const reason = oneOf(details.reason, ERROR_REASONS);
  if (reason) return new SummaryError(reason, reason === "unauthenticated" ? "unauthenticated" : "unknown", toUsage(details.usage));
  // a function that is not deployed answers not-found without details: the feature is off
  if (code === "functions/not-found") return new SummaryError("not_enabled", "unknown");
  if (code === "functions/deadline-exceeded") return new SummaryError(null, "timeout");
  if (code === "functions/unauthenticated") return new SummaryError("unauthenticated", "unauthenticated");
  if ((code === "functions/internal" && /\[0\]\s*$/.test(message)) || /network|failed to fetch|offline/i.test(message) || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    return new SummaryError(null, "offline");
  }
  return new SummaryError(null, "unknown");
}

/** Off, or this account left the pilot: hide the summaries. */
export const isUnavailableError = (e: SummaryError | null | undefined) => !!e && (e.reason === "not_enabled" || e.reason === "not_allowed");

/* ---------- Calls ---------- */

const CALL_MS = 15_000;
const READ_MS = 35_000;
const COMMITMENTS_MS = 100_000;
const FATHOM_MS = 30_000;

const remote = () => import("./firebase");

async function call(name: string, data: unknown, timeoutMs: number): Promise<unknown> {
  if (!LIVE) throw new SummaryError("not_enabled", "unknown");
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new SummaryError(null, "offline");
  try {
    return await (await remote()).callFunction(name, data, timeoutMs);
  } catch (error) {
    throw toSummaryError(error);
  }
}

/* ---------- The summaries cache (one visit, one account) ---------- */

export type SummariesState = {
  status: SummaryStatus | null;
  statusError: SummaryError | null;
  lists: Readonly<Record<string, ListSnapshot>>;
  listErrors: Readonly<Record<string, SummaryError>>;
  details: Readonly<Record<string, SummaryDetail>>;
  detailErrors: Readonly<Record<string, SummaryError>>;
  /** Asks in flight, by list key or summary id (a list or a summary shows its spinner). */
  loading: Readonly<Record<string, true>>;
  fathom: FathomStatus | null;
  fathomError: SummaryError | null;
  commitments: Readonly<Record<string, CommitmentsEntry>>;
};

export type CommitmentsEntry = { state: CommitmentState; commitments: Commitments | null; usage: AiUsage | null };

const EMPTY: SummariesState = { status: null, statusError: null, lists: {}, listErrors: {}, details: {}, detailErrors: {}, loading: {}, fathom: null, fathomError: null, commitments: {} };

let cache: SummariesState = EMPTY;
let owner: string | null = null;
/** Bumped on sign-out, so an answer for the last account is never kept. */
let epoch = 0;
/** Bumped by every summaryAction answer: a read that started before it is asked again. */
let actionSeq = 0;
let statusAt = 0;
const inFlight = new Map<string, Promise<unknown>>();
const listeners = new Set<() => void>();

function set(patch: Partial<SummariesState>) {
  cache = { ...cache, ...patch };
  for (const l of listeners) l();
}

function without<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  if (!(key in record)) return record as Record<string, T>;
  const next = { ...record };
  delete next[key];
  return next;
}

/** The signed-in account (the agenda frame calls it); a new account starts empty. */
export function bindSummariesUser(uid: string | null) {
  if (uid === owner) return;
  owner = uid;
  epoch += 1;
  inFlight.clear();
  statusAt = 0;
  cache = EMPTY;
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => cache;
const serverSnapshot = () => EMPTY;

export function useSummaries(): SummariesState {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

const listKey = (view: ListView, meetingId: string | null) => (view === "meeting" ? `meeting:${meetingId ?? ""}` : view);

/** Shared asks: a second call while one is in flight waits for the same answer. */
function once<T>(key: string, run: () => Promise<T>): Promise<T> {
  const current = inFlight.get(key);
  if (current) return current as Promise<T>;
  const p = run().finally(() => {
    if (inFlight.get(key) === p) inFlight.delete(key);
  });
  inFlight.set(key, p);
  return p;
}

function setLoading(key: string, on: boolean) {
  set({ loading: on ? { ...cache.loading, [key]: true } : without(cache.loading, key) });
}

/** The account's summary status (asked once per visit; maxAgeMs asks again when older). */
export function loadSummaryStatus(opts: { maxAgeMs?: number } = {}): Promise<SummaryStatus> {
  if (cache.status && (opts.maxAgeMs === undefined || Date.now() - statusAt < opts.maxAgeMs)) return Promise.resolve(cache.status);
  return refreshSummaryStatus();
}

export function refreshSummaryStatus(): Promise<SummaryStatus> {
  if (!LIVE) {
    set({ status: DISABLED_STATUS, statusError: null });
    return Promise.resolve(DISABLED_STATUS);
  }
  const myEpoch = epoch;
  const seq = actionSeq;
  return once("status", async () => {
    let answer: SummaryStatus;
    try {
      answer = toStatus(await call("summaryStatus", {}, CALL_MS));
    } catch (error) {
      const e = toSummaryError(error);
      if (myEpoch !== epoch) throw e;
      if (e.reason === "not_enabled") answer = DISABLED_STATUS;
      else {
        set({ statusError: e });
        throw e;
      }
    }
    if (myEpoch !== epoch) return answer;
    // an action answered meanwhile: its status is at least as new
    if (seq !== actionSeq && cache.status) return cache.status;
    statusAt = Date.now();
    set({ status: answer, statusError: null });
    return answer;
  });
}

/* summaryAction */

function rowOf(item: SummaryRow | SummaryDetail): SummaryRow {
  const { summaryId, status, title, summaryDate, receivedAt, tier, recipientBound, fresh, inboxReason, refusedReason, senderDomain, count, match, suggestions, commitments, notetaker } = item;
  return { summaryId, status, title, summaryDate, receivedAt, tier, recipientBound, fresh, inboxReason, refusedReason, senderDomain, count, match, suggestions, ...(commitments ? { commitments } : {}), notetaker };
}

function belongs(s: Pick<ListSnapshot, "view" | "meetingId">, item: Pick<SummaryRow, "status" | "match">) {
  switch (s.view) {
    case "inbox":
      return item.status === "inbox";
    case "recent":
      return item.status === "matched" || item.status === "kept";
    case "refused":
      return item.status === "refused";
    case "meeting":
      return item.status === "matched" && item.match !== null && item.match.meetingId === s.meetingId;
  }
}

const newestFirst = (items: SummaryRow[]) => [...items].sort((a, b) => (Date.parse(b.receivedAt) || 0) - (Date.parse(a.receivedAt) || 0));

function withState<T extends SummaryRow>(item: T, change: StateChange): T {
  const before = item.match?.meetingId ?? null;
  // suggestions exist only on inbox rows, and never the meeting it was just taken from
  const suggestions = change.status === "inbox" ? item.suggestions.filter((s) => s.meetingId !== before) : [];
  return { ...item, status: change.status, inboxReason: change.inboxReason, match: change.match, suggestions };
}

function applyChange(change: StateChange) {
  const detail = cache.details[change.summaryId];
  let copy: SummaryRow | null = detail ? rowOf(detail) : null;
  if (!copy) for (const s of Object.values(cache.lists)) copy = copy ?? s.items.find((i) => i.summaryId === change.summaryId) ?? null;
  const patched = copy ? withState(copy, change) : null;
  const lists: Record<string, ListSnapshot> = {};
  for (const [key, s] of Object.entries(cache.lists)) {
    const others = s.items.filter((i) => i.summaryId !== change.summaryId);
    lists[key] = patched && belongs(s, patched) ? { ...s, items: newestFirst([patched, ...others]) } : others.length !== s.items.length ? { ...s, items: others } : s;
  }
  set({ lists, details: detail ? { ...cache.details, [change.summaryId]: withState(detail, change) } : cache.details });
}

function removeSummary(summaryId: string) {
  const lists: Record<string, ListSnapshot> = {};
  for (const [key, s] of Object.entries(cache.lists)) lists[key] = s.items.some((i) => i.summaryId === summaryId) ? { ...s, items: s.items.filter((i) => i.summaryId !== summaryId) } : s;
  set({ lists, details: without(cache.details, summaryId), commitments: without(cache.commitments, summaryId) });
}

type ActionRequest =
  | { op: "create_address" | "regenerate_address" }
  | { op: "set_mailboxes"; mailboxes: string[] }
  | { op: "dismiss_gmail"; gmailAddress: string }
  | { op: "attach"; summaryId: string; meetingId: string; occurrenceDate: string | null }
  | { op: "detach" | "keep" | "delete"; summaryId: string }
  | { op: "disconnect"; deleteSummaries: boolean };

async function act(request: ActionRequest): Promise<{ changed: boolean; status: SummaryStatus }> {
  const myEpoch = epoch;
  const raw = obj(await call("summaryAction", request, CALL_MS));
  let status: SummaryStatus;
  let change: StateChange | null;
  try {
    status = toStatus(raw.status);
    change = toStateChange(raw.summary);
  } catch (error) {
    throw toSummaryError(error);
  }
  if (myEpoch !== epoch) return { changed: raw.changed === true, status };
  actionSeq += 1;
  statusAt = Date.now();
  set({ status, statusError: null });
  if (request.op === "delete") removeSummary(request.summaryId);
  else if (request.op === "disconnect" && request.deleteSummaries) set({ lists: {}, details: {}, commitments: {} });
  else if (change) applyChange(change);
  return { changed: raw.changed === true, status };
}

export const summaryActions = {
  createAddress: () => act({ op: "create_address" }),
  regenerateAddress: () => act({ op: "regenerate_address" }),
  setMailboxes: (mailboxes: string[]) => act({ op: "set_mailboxes", mailboxes }),
  dismissGmail: (gmailAddress: string) => act({ op: "dismiss_gmail", gmailAddress }),
  /** File under a meeting: the master id and, for a series, the ORIGINAL date of the occurrence. */
  attach: (summaryId: string, meetingId: string, occurrenceDate: string | null) => act({ op: "attach", summaryId, meetingId, occurrenceDate }),
  /** "Not this meeting": back to the inbox, and that meeting is not suggested again. */
  detach: (summaryId: string) => act({ op: "detach", summaryId }),
  keep: (summaryId: string) => act({ op: "keep", summaryId }),
  remove: (summaryId: string) => act({ op: "delete", summaryId }),
  disconnect: (deleteSummaries: boolean) => act({ op: "disconnect", deleteSummaries }),
};

/* summaryRead */

/** A list view (newest first); 'meeting' needs the meeting's id (the master id for a series). */
export function loadSummaryList(view: ListView, meetingId: string | null = null): Promise<ListSnapshot> {
  const key = listKey(view, meetingId);
  return once(`list:${key}`, async () => {
    const myEpoch = epoch;
    const seq = actionSeq;
    setLoading(key, true);
    try {
      const raw = obj(await call("summaryRead", view === "meeting" ? { op: "list", view, meetingId } : { op: "list", view }, READ_MS));
      if (raw.op !== "list" || raw.view !== view) throw new BadAnswer("bad list");
      const answer: ListSnapshot = { view, meetingId, items: arr(raw.items).map(toRow), hasMore: raw.hasMore === true };
      if (myEpoch !== epoch) return answer;
      // an action answered while this read was in flight: read again, so a row the user just
      // filed, kept or deleted never comes back
      if (seq !== actionSeq) {
        inFlight.delete(`list:${key}`);
        return await loadSummaryList(view, meetingId);
      }
      const details = { ...cache.details };
      for (const item of answer.items) {
        const d = details[item.summaryId];
        if (d) details[item.summaryId] = { ...d, status: item.status, inboxReason: item.inboxReason, match: item.match, suggestions: item.suggestions, ...(item.commitments ? { commitments: item.commitments } : {}) };
      }
      // the whole inbox is the inbox count
      const status = view === "inbox" && !answer.hasMore && cache.status && cache.status.inboxCount !== answer.items.length ? { ...cache.status, inboxCount: answer.items.length } : cache.status;
      set({ lists: { ...cache.lists, [key]: answer }, listErrors: without(cache.listErrors, key), details, status });
      return answer;
    } catch (error) {
      const e = toSummaryError(error);
      if (myEpoch === epoch) set({ listErrors: { ...cache.listErrors, [key]: e } });
      throw e;
    } finally {
      if (myEpoch === epoch) setLoading(key, false);
    }
  });
}

export const knownList = (s: SummariesState, view: ListView, meetingId: string | null = null) => s.lists[listKey(view, meetingId)] ?? null;
export const listError = (s: SummariesState, view: ListView, meetingId: string | null = null) => s.listErrors[listKey(view, meetingId)] ?? null;
export const listLoading = (s: SummariesState, view: ListView, meetingId: string | null = null) => !!s.loading[listKey(view, meetingId)];

/** The full view of one summary. A deleted one (here or elsewhere) throws not_found and is forgotten. */
export function loadSummary(summaryId: string): Promise<SummaryDetail> {
  return once(`get:${summaryId}`, async () => {
    const myEpoch = epoch;
    const seq = actionSeq;
    setLoading(`get:${summaryId}`, true);
    try {
      const raw = obj(await call("summaryRead", { op: "get", summaryId }, READ_MS));
      if (raw.op !== "get") throw new BadAnswer("bad get");
      const detail = toDetail(raw.summary);
      if (detail.summaryId !== summaryId) throw new BadAnswer("bad get");
      if (myEpoch !== epoch) return detail;
      if (seq !== actionSeq) {
        inFlight.delete(`get:${summaryId}`);
        return await loadSummary(summaryId);
      }
      set({ details: { ...cache.details, [summaryId]: detail }, detailErrors: without(cache.detailErrors, summaryId) });
      return detail;
    } catch (error) {
      const e = toSummaryError(error);
      if (myEpoch === epoch) {
        if (e.reason === "not_found") removeSummary(summaryId);
        set({ detailErrors: { ...cache.detailErrors, [summaryId]: e } });
      }
      throw e;
    } finally {
      if (myEpoch === epoch) setLoading(`get:${summaryId}`, false);
    }
  });
}

/** The suggested-task facts of a summary after a commitments answer ("Review commitments (5)"). */
function applyFacts(summaryId: string, facts: ListCommitments) {
  const same = (c: ListCommitments | undefined) => !!c && c.state === facts.state && c.open === facts.open && c.accepted === facts.accepted;
  const lists: Record<string, ListSnapshot> = {};
  for (const [key, s] of Object.entries(cache.lists)) {
    lists[key] = s.items.some((i) => i.summaryId === summaryId && !same(i.commitments)) ? { ...s, items: s.items.map((i) => (i.summaryId === summaryId ? { ...i, commitments: { ...facts } } : i)) } : s;
  }
  const d = cache.details[summaryId];
  set({ lists, details: d && !same(d.commitments) ? { ...cache.details, [summaryId]: { ...d, commitments: { ...facts } } } : cache.details });
}

/* ---------- Connect Fathom ---------- */

export const FATHOM_UNAVAILABLE: FathomStatus = { available: false, connected: false, connectedAt: null, lastEventAt: null };
/**
 * Set while a Fathom sign-in started in this browser tab is under way: the page
 * it started on (the way back checks it, and goes on to that page's language).
 */
export const FATHOM_STARTED_KEY = "mg-fathom-started";
const SYNC_EVERY_MS = 60_000;
let lastSyncAsk = 0;

async function fathomCall(request: Raw) {
  return obj(await call("fathomConnect", request, FATHOM_MS));
}

export async function loadFathomStatus(): Promise<FathomStatus> {
  if (!LIVE) return FATHOM_UNAVAILABLE;
  const myEpoch = epoch;
  try {
    const status = toFathom((await fathomCall({ op: "status" })).status);
    if (myEpoch === epoch) set({ fathom: status, fathomError: null });
    return status;
  } catch (error) {
    const e = toSummaryError(error);
    // not deployed, or not for this account: simply not offered
    if (isUnavailableError(e)) {
      if (myEpoch === epoch) set({ fathom: FATHOM_UNAVAILABLE, fathomError: null });
      return FATHOM_UNAVAILABLE;
    }
    if (myEpoch === epoch) set({ fathomError: e });
    throw e;
  }
}

/**
 * Starts a Fathom sign-in: the server makes sure the private address exists and
 * answers Fathom's sign-in page. target "web": Fathom sends the browser back to
 * the website's page, an address fixed on the server
 * (https://meetingguard.ai/app/summaries/), with the result in the fragment
 * (see parseFathomReturn).
 */
export async function startFathom(): Promise<string | null> {
  const r = await fathomCall({ op: "start", target: "web" });
  const url = str(r.authorizeUrl);
  return url && url.startsWith("https://") ? url : null;
}

/** Finishes a sign-in with the one-time code of the way back; connects only for the user who started. */
export async function completeFathom(completion: string): Promise<{ result: "connected" } | { result: "error"; reason: FathomReason | null }> {
  const r = await fathomCall({ op: "complete", completion });
  const done = obj(r.completed);
  set({ fathom: toFathom(r.status) });
  return done.result === "connected" ? { result: "connected" } : { result: "error", reason: oneOf(done.reason, FATHOM_REASONS) ?? "server_error" };
}

export async function disconnectFathom(): Promise<{ remoteRemoved: boolean | null }> {
  const r = await fathomCall({ op: "disconnect" });
  set({ fathom: toFathom(r.status) });
  return { remoteRemoved: typeof r.remoteRemoved === "boolean" ? r.remoteRemoved : null };
}

/** The backup to Fathom's own delivery: asks Fathom for recent recordings. Best effort, at most once a minute. */
export async function syncFathom(force = false): Promise<{ imported: number } | null> {
  if (!LIVE) return null;
  if (!force && Date.now() - lastSyncAsk < SYNC_EVERY_MS) return null;
  lastSyncAsk = Date.now();
  try {
    const synced = obj((await fathomCall({ op: "sync" })).synced);
    return synced.ran === true ? { imported: int(synced.imported) } : null;
  } catch {
    return null;
  }
}

const COMPLETION = /^[A-Za-z0-9_-]{43}$/;

/**
 * What the way back from Fathom says (result, reason, the one-time code), or null
 * when the address is not one. The server puts it in the fragment, so the code
 * reaches no server log: #fathom=pending&completion=..., #fathom=cancelled or
 * #fathom=error&reason=...
 */
export function parseFathomReturn(hash: string): { result: "connected" } | { result: "cancelled" } | { result: "error"; reason: FathomReason | null } | { result: "pending"; completion: string } | null {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const result = oneOf(q.get("fathom"), FATHOM_RESULTS);
  if (!result) return null;
  if (result === "pending") {
    const completion = q.get("completion") ?? "";
    return COMPLETION.test(completion) ? { result, completion } : { result: "error", reason: null };
  }
  if (result === "error") return { result, reason: oneOf(q.get("reason"), FATHOM_REASONS) };
  return { result };
}

const SUMMARIES_PAGE = /^\/(es\/)?app\/summaries\/?$/;

/**
 * The summaries page of the language the sign-in started in, when the way back
 * landed on the other one (the server's address is the English page); null when
 * it is already the right page.
 */
export function fathomReturnPage(startedOn: string | null, pathname: string): string | null {
  if (!startedOn || !SUMMARIES_PAGE.test(startedOn) || !SUMMARIES_PAGE.test(pathname)) return null;
  const page = (p: string) => (p.startsWith("/es/") ? "/es/app/summaries/" : "/app/summaries/");
  return page(startedOn) === page(pathname) ? null : page(startedOn);
}

/* ---------- Suggested tasks (summaryCommitments) ---------- */

const writeSeq = new Map<string, number>();

function storeCommitments(summaryId: string, answer: CommitmentsAnswer) {
  const previous = cache.commitments[summaryId];
  set({ commitments: { ...cache.commitments, [summaryId]: { state: answer.state, commitments: answer.commitments, usage: answer.usage ?? previous?.usage ?? null } } });
  if (answer.commitments) {
    let open = 0;
    let accepted = 0;
    for (const item of answer.commitments.items) {
      if (item.status === "open") open += 1;
      else if (item.status === "accepted") accepted += 1;
    }
    applyFacts(summaryId, { state: answer.state, open, accepted });
  }
}

async function commitmentsCall(request: Raw & { op: string; summaryId: string }): Promise<CommitmentsAnswer> {
  const myEpoch = epoch;
  try {
    const answer = toCommitmentsAnswer(await call("summaryCommitments", request, COMMITMENTS_MS), request.op);
    if (request.op === "decide") {
      const decisions = arr(request.decisions);
      if (answer.results.length !== decisions.length) throw new BadAnswer("bad results");
    }
    return answer;
  } catch (error) {
    const e = toSummaryError(error);
    if (myEpoch === epoch && e.reason === "not_found") set({ commitments: without(cache.commitments, request.summaryId) });
    throw e;
  }
}

/** The current suggestions; never calls the model, never charges. */
export function getCommitments(summaryId: string): Promise<CommitmentsAnswer> {
  return once(`commitments:${summaryId}`, async () => {
    const myEpoch = epoch;
    const seq = writeSeq.get(summaryId) ?? 0;
    const answer = await commitmentsCall({ op: "get", summaryId });
    // a prepare or decide answered while this get was in flight: its answer is newer
    if (myEpoch === epoch && seq === (writeSeq.get(summaryId) ?? 0)) storeCommitments(summaryId, answer);
    return answer;
  });
}

function tookWrite(summaryId: string, answer: CommitmentsAnswer, myEpoch: number) {
  if (myEpoch !== epoch) return;
  writeSeq.set(summaryId, (writeSeq.get(summaryId) ?? 0) + 1);
  storeCommitments(summaryId, answer);
}

/** 'as_written' is free; 'ai' sends the text to OpenAI through the server (1 AI action, the first time only). */
export async function prepareCommitments(summaryId: string, mode: CommitmentMode): Promise<CommitmentsAnswer> {
  const myEpoch = epoch;
  const answer = await commitmentsCall({ op: "prepare", summaryId, mode });
  tookWrite(summaryId, answer, myEpoch);
  return answer;
}

/**
 * Accept (the server creates the task), drop, restore or remove (Undo). A stale
 * key, a timeout or a server failure reads the list again first: the change may
 * have been saved.
 */
export async function decideCommitments(summaryId: string, key: string, decisions: CommitmentDecision[], timezone: string, language: string): Promise<CommitmentsAnswer> {
  const myEpoch = epoch;
  try {
    const answer = await commitmentsCall({ op: "decide", summaryId, key, timezone, language, decisions });
    tookWrite(summaryId, answer, myEpoch);
    return answer;
  } catch (error) {
    const e = toSummaryError(error);
    if (myEpoch === epoch && (e.reason === "stale" || e.code === "timeout" || e.reason === "upstream_error" || (e.reason === null && e.code === "unknown"))) {
      try {
        await getCommitments(summaryId);
      } catch {
        // the caller reports the failure; the reload is best effort
      }
    }
    throw e;
  }
}
