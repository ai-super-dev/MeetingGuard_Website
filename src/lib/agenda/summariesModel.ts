/*
 * The rules of the meeting summaries pages (W2), ported from the app's screen
 * models (src/screens/summaries/*Model.ts and src/components/commitments/
 * commitmentEditModel.ts), so the website decides exactly as the phone does:
 * which view shows, mailbox checks, Gmail codes, the inbox cards, the summary
 * text split into sections, the copies of one meeting, the "Choose a meeting"
 * day list, and the suggested tasks (selection, default reminders, the task
 * each one becomes). No React, no Firebase. Texts are keys of summariesI18n.
 */

import type { Meeting, Occurrence } from "./types";
import { occurrences } from "./recurrence";
import { addDays, dayKey, fromZoned, isDayKey, isValidZone, weekday } from "./time";
import {
  FILED_KEEP_DAYS,
  SUMMARY_LIMITS,
  isUnavailableError,
  summariesAvailable,
  type Commitments,
  type CommitmentDecision,
  type CommitmentDraft,
  type CommitmentDue,
  type CommitmentFlag,
  type CommitmentItem,
  type CommitmentOwner,
  type CommitmentState,
  type DecisionResult,
  type GmailRequest,
  type ListCommitments,
  type SummaryDetail,
  type SummaryError,
  type SummaryItem,
  type SummaryRow,
  type SummarySection,
  type SummaryStatus,
  type Suggestion,
} from "./summaries";
import type { TextParam, TextRef } from "./summariesI18n";

/* ---------- Errors ---------- */

/** The text of a failed call (the server's reason, offline or timeout, else the generic one). */
export function errorKey(e: SummaryError | null): string {
  if (!e) return "errors.generic";
  if (e.reason === "quota_exceeded" || e.reason === "stale") return `commitments.errors.${e.reason}`;
  if (e.reason) return `errors.${e.reason}`;
  if (e.code === "offline" || e.code === "timeout") return `commitments.errors.${e.code}`;
  return "errors.generic";
}

/* ---------- Connect (address and setup) ---------- */

export type ConnectView = "loading" | "error" | "unavailable" | "not_ready" | "create" | "connected";

export function connectView(status: SummaryStatus | null, error: SummaryError | null): ConnectView {
  if (status === null) return error === null ? "loading" : isUnavailableError(error) ? "unavailable" : "error";
  if (!summariesAvailable(status)) return "unavailable";
  if (status.address !== null) return "connected";
  return status.ready ? "create" : "not_ready";
}

/** not_ready reads "being set up"; the rest as their reason. */
export const connectErrorKey = (e: SummaryError) => (e.reason === "not_ready" ? "connect.notReady" : errorKey(e));

/** After these the cached status is out of date: ask again. */
export const refreshAfterError = (e: SummaryError) => e.reason === "not_enabled" || e.reason === "not_allowed" || e.reason === "not_ready";

export type MailboxProblem = "invalid" | "reserved" | "duplicate" | "maxReached";

const ADDR_SPEC =
  /^(?=[^@]{1,64}@)[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const domainOf = (address: string) => address.slice(address.lastIndexOf("@") + 1).toLowerCase();
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** One typed mailbox: a plain address, not on the private address's domain, not listed, room left. */
export function checkNewMailbox(input: string, list: readonly string[], privateAddress: string | null): { ok: true; mailbox: string } | { ok: false; problem: MailboxProblem } {
  const mailbox = input.trim().toLowerCase();
  if (mailbox.length > 254 || !ADDR_SPEC.test(mailbox)) return { ok: false, problem: "invalid" };
  if (privateAddress !== null && domainOf(mailbox) === domainOf(privateAddress)) return { ok: false, problem: "reserved" };
  if (list.some((entry) => same(entry, mailbox))) return { ok: false, problem: "duplicate" };
  if (list.length >= SUMMARY_LIMITS.maxMailboxes) return { ok: false, problem: "maxReached" };
  return { ok: true, mailbox };
}

export const sameMailboxes = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((entry, i) => same(entry, b[i] ?? ""));

/** What Save does: the edited list plus a typed address still in the box; nothing when unchanged. */
export function planMailboxSave(saved: readonly string[], draft: readonly string[] | null, pending: string, privateAddress: string | null): { kind: "unchanged" } | { kind: "save"; mailboxes: string[] } | { kind: "problem"; problem: MailboxProblem } {
  let list = [...(draft ?? saved)];
  if (pending.trim() !== "") {
    const check = checkNewMailbox(pending, list, privateAddress);
    if (!check.ok) return { kind: "problem", problem: check.problem };
    list = [...list, check.mailbox];
  }
  return sameMailboxes(list, saved) ? { kind: "unchanged" } : { kind: "save", mailboxes: list };
}

export type GmailCard = { request: GmailRequest; prominent: boolean; key: string };
export const gmailKey = (r: GmailRequest) => `${r.gmailAddress.toLowerCase()}|${r.code}|${r.receivedAt}`;

/** Codes from a listed mailbox are shown big with Copy; anyone else gets "someone else asked". */
export function gmailCards(status: Pick<SummaryStatus, "gmailRequests" | "mailboxes">): GmailCard[] {
  const listed = new Set(status.mailboxes.map((m) => m.toLowerCase()));
  const cards = status.gmailRequests.map((request) => ({ request, prominent: listed.has(request.gmailAddress.toLowerCase()), key: gmailKey(request) }));
  return [...cards.filter((c) => c.prominent), ...cards.filter((c) => !c.prominent)];
}

/** How long the page keeps checking for a Gmail code after the user went to set one up. */
export const GMAIL_WAIT_MS = 30 * 60 * 1000;
export type GmailWait = { since: number; seen: string[] };
export const startGmailWait = (status: SummaryStatus | null, now: number): GmailWait => ({ since: now, seen: (status?.gmailRequests ?? []).map(gmailKey) });
export function gmailWaitActive(wait: GmailWait | null, status: SummaryStatus | null, now: number) {
  if (!wait || !status || now - wait.since > GMAIL_WAIT_MS) return false;
  const seen = new Set(wait.seen);
  return !status.gmailRequests.some((r) => !seen.has(gmailKey(r)));
}

/** The page checks the status every few seconds while it waits for the first summary or a Gmail code. */
export const STATUS_POLL_MS = 8_000;
export const shouldPollStatus = (status: SummaryStatus | null, gmailWaiting: boolean) =>
  !!status && summariesAvailable(status) && status.address !== null && (status.lastReceivedAt === null || gmailWaiting);

/** "Nothing has arrived yet": an address in use for 24 hours with nothing received. */
export function showMicrosoftHint(status: SummaryStatus | null, now: number) {
  if (!status || status.address === null || status.lastReceivedAt !== null) return false;
  const times = [status.addressCreatedAt, status.lastRefused?.at, ...status.gmailRequests.map((r) => r.receivedAt)].map((v) => (v ? Date.parse(v) : NaN)).filter((v) => Number.isFinite(v));
  const created = status.addressCreatedAt ? Date.parse(status.addressCreatedAt) : NaN;
  const since = Number.isFinite(created) ? created : times.length ? Math.min(...times) : null;
  return since !== null && now - since >= 24 * 60 * 60 * 1000;
}

export const SETUP_TABS = ["gmail", "outlook", "other"] as const;
export type SetupTab = (typeof SETUP_TABS)[number];
export const SETUP_STEPS: Record<SetupTab, number> = { gmail: 5, outlook: 3, other: 3 };
export const SETUP_LINKS = {
  gmailForwarding: "https://mail.google.com/mail/u/0/#settings/fwdandpop",
  gmailFilters: "https://mail.google.com/mail/u/0/#settings/filters",
  outlookRules: "https://outlook.office.com/mail/options/mail/rules",
} as const;
export const SETUP_EXTRAS: Record<SetupTab, { links: { labelKey: string; url: string; waitsForGmailCode: boolean }[]; noteKey: string | null; adminKey: string | null }> = {
  gmail: {
    links: [
      { labelKey: "connect.setup.gmail.openForwarding", url: SETUP_LINKS.gmailForwarding, waitsForGmailCode: true },
      { labelKey: "connect.setup.gmail.openFilters", url: SETUP_LINKS.gmailFilters, waitsForGmailCode: false },
    ],
    noteKey: "connect.setup.gmail.workspace",
    adminKey: "connect.setup.admin.google",
  },
  outlook: { links: [{ labelKey: "connect.setup.outlook.openRules", url: SETUP_LINKS.outlookRules, waitsForGmailCode: false }], noteKey: "connect.setup.outlook.company", adminKey: "connect.setup.admin.microsoft" },
  other: { links: [], noteKey: null, adminKey: null },
};

/** The tab that opens first: the mail service of the first listed mailbox that tells, else Gmail. */
export function defaultSetupTab(mailboxes: readonly string[]): SetupTab {
  for (const m of mailboxes) {
    const d = domainOf(m);
    if (d === "gmail.com" || d === "googlemail.com") return "gmail";
    if (/^(?:outlook|hotmail|live|msn)\.[a-z]{2,}(?:\.[a-z]{2,})?$/.test(d)) return "outlook";
  }
  return "gmail";
}

/* ---------- Inbox ---------- */

export type InboxView = "loading" | "unavailable" | "error" | "empty" | "content";

export function inboxView(input: { status: SummaryStatus | null; statusError: SummaryError | null; waiting: SummaryRow[] | null; waitingError: SummaryError | null; recent: SummaryRow[] | null; recentError: SummaryError | null }): { view: InboxView; error: SummaryError | null } {
  const { status, statusError, waiting, waitingError, recent, recentError } = input;
  if ([statusError, waitingError, recentError].some(isUnavailableError)) return { view: "unavailable", error: null };
  if (status === null) return statusError ? { view: "error", error: statusError } : { view: "loading", error: null };
  if (!summariesAvailable(status)) return { view: "unavailable", error: null };
  if (waiting === null) return waitingError ? { view: "error", error: waitingError } : { view: "loading", error: null };
  if (waiting.length === 0) {
    if (recent === null) return recentError ? { view: "content", error: null } : { view: "loading", error: null };
    if (recent.length === 0) return { view: "empty", error: null };
  }
  return { view: "content", error: null };
}

export const suggestionKey = (s: Pick<Suggestion, "meetingId" | "occurrenceDate">) => `${s.meetingId}|${s.occurrenceDate ?? ""}`;

/** One-click "File under ...": never on a summary not addressed to the user, at most 3, no repeats. */
export function fileUnderSuggestions(item: Pick<SummaryRow, "inboxReason" | "suggestions">): Suggestion[] {
  if (item.inboxReason === "not_addressed_to_you") return [];
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const s of item.suggestions) {
    const key = suggestionKey(s);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= SUMMARY_LIMITS.maxSuggestions) break;
  }
  return out;
}

export type RefusedDay = { day: string; count: number; reason: SummaryRow["refusedReason"]; senderDomain: string | null };

/** One row per UTC day, newest first (rows of the same day merged). */
export function refusedDayRows(items: readonly SummaryRow[]): RefusedDay[] {
  const byDay = new Map<string, RefusedDay & { latest: number }>();
  for (const item of items) {
    if (item.status !== "refused") continue;
    const fromId = /^refused-(\d{4}-\d{2}-\d{2})$/.exec(item.summaryId)?.[1];
    const at = Date.parse(item.receivedAt);
    const day = fromId && isDayKey(fromId) ? fromId : Number.isFinite(at) ? new Date(at).toISOString().slice(0, 10) : null;
    if (!day) continue;
    const latest = Number.isFinite(at) ? at : 0;
    const existing = byDay.get(day);
    if (!existing) {
      byDay.set(day, { day, count: item.count ?? 1, reason: item.refusedReason, senderDomain: item.senderDomain, latest });
      continue;
    }
    existing.count += item.count ?? 1;
    if (latest > existing.latest) Object.assign(existing, { latest, reason: item.refusedReason, senderDomain: item.senderDomain });
  }
  return [...byDay.values()].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)).map(({ day, count, reason, senderDomain }) => ({ day, count, reason, senderDomain }));
}

/* ---------- One summary ---------- */

export function summaryTitle(s: Pick<SummaryRow, "title"> & Partial<Pick<SummaryDetail, "titleLine">>): string | null {
  const title = (s.title ?? s.titleLine ?? "").trim();
  return title === "" ? null : title;
}

/** Who wrote it and how it was checked. */
export function originLines(s: Pick<SummaryDetail, "tier" | "senderDomain" | "forwardedBy">, received: string): TextRef[] {
  const receivedLine: TextRef = { key: "common.received", params: { time: received } };
  if (s.tier === "vendor_verified") return [s.senderDomain ? { key: "common.origin.vendor", params: { domain: s.senderDomain, time: received } } : { key: "common.origin.vendorNoDomain", params: { time: received } }];
  if (s.tier === "user_forwarded") return [s.forwardedBy ? { key: "common.origin.forwarded", params: { address: s.forwardedBy } } : { key: "common.origin.forwardedNoAddress" }, receivedLine];
  return [receivedLine];
}

/** The weaker trust facts of a notetaker-signed summary, unless the inbox reason says the same. */
export function trustNoteKeys(s: Pick<SummaryRow, "tier" | "recipientBound" | "fresh" | "status" | "inboxReason">): string[] {
  if (s.tier !== "vendor_verified") return [];
  const reason = s.status === "inbox" ? s.inboxReason : null;
  const notes: string[] = [];
  if (!s.recipientBound && reason !== "not_addressed_to_you") notes.push("view.trust.notBound");
  if (!s.fresh && reason !== "old_summary") notes.push("view.trust.notFresh");
  return notes;
}

export function matchLine(s: Pick<SummaryRow, "status" | "match">, formatStart: (iso: string) => string): TextRef {
  if (s.status === "matched") return s.match ? { key: `view.match.${s.match.method}`, params: { title: s.match.meetingSnapshot.title, time: formatStart(s.match.meetingSnapshot.startAt) } } : { key: "common.status.matched" };
  return { key: s.status === "kept" ? "view.match.kept" : "view.match.inbox" };
}

export function viewActions(s: Pick<SummaryRow, "status" | "match">) {
  const filed = s.status === "matched" && s.match !== null;
  return { notThisMeeting: filed, move: filed, choose: s.status === "inbox" || s.status === "kept", keep: s.status === "inbox" };
}

export type AttachTarget = { summaryId: string; summaryDate: string | null; receivedAt: string; mode: "file" | "move"; currentMeetingId: string | null; currentOccurrenceDate: string | null };

export function attachTargetFor(s: Pick<SummaryRow, "summaryId" | "summaryDate" | "receivedAt" | "status" | "match">): AttachTarget {
  const match = s.status === "matched" ? s.match : null;
  return { summaryId: s.summaryId, summaryDate: s.summaryDate, receivedAt: s.receivedAt, mode: match ? "move" : "file", currentMeetingId: match?.meetingId ?? null, currentOccurrenceDate: match?.occurrenceDate ?? null };
}

export type ViewBlock = { kind: "text"; key: string; text: string } | { kind: "item"; key: string; text: string; item: SummaryItem };
export type ViewSection = { id: string; kind: SummarySection["kind"]; heading: string | null; headingKey: string | null; derived: boolean; blocks: ViewBlock[] };

const NOTHING_LEFT = /^[\s*_~`#:.!?|=()[\]-]*$/;

function headingLineRest(rest: string) {
  const cleaned = rest.replace(/^[*_~`]+/, "").replace(/^\s*\(\d{1,4}\)/, "").replace(/^[\s*_~`:]+/, "").trim();
  return NOTHING_LEFT.test(cleaned) ? "" : cleaned;
}

function freeText(gap: string, beforeItem: boolean) {
  let body = gap;
  if (beforeItem) {
    const lastBreak = body.lastIndexOf("\n");
    body = lastBreak === -1 ? "" : body.slice(0, lastBreak);
  }
  return body
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

/** An item as one line: hard-wrapped continuation lines joined with a space. */
export const itemDisplayText = (item: Pick<SummaryItem, "text">) => item.text.replace(/[ \t]*\r?\n[ \t]*/g, " ").trim();

function withoutLine(value: string, line: string | null) {
  if (line === null) return value;
  const breakAt = value.indexOf("\n");
  const first = (breakAt === -1 ? value : value.slice(0, breakAt)).trim();
  if (first !== line.trim()) return value;
  return breakAt === -1 ? "" : value.slice(breakAt + 1).trim();
}

function sectionBlocks(text: string, section: SummarySection, dropLine: string | null): ViewBlock[] {
  const end = Math.min(Math.max(section.end, section.start), text.length);
  const blocks: ViewBlock[] = [];
  const pushText = (value: string) => {
    if (value !== "") blocks.push({ kind: "text", key: `${section.id}:t${blocks.length}`, text: value });
  };
  let cursor = Math.min(section.start, end);
  if (section.heading !== null) {
    const breakAt = text.indexOf("\n", cursor);
    const lineEnd = breakAt === -1 || breakAt > end ? end : breakAt;
    const headingEnd = text.startsWith(section.heading, cursor) ? cursor + section.heading.length : lineEnd;
    pushText(headingLineRest(text.slice(Math.min(headingEnd, lineEnd), lineEnd)));
    cursor = lineEnd;
  }
  const items = section.items.filter((i) => i.start >= cursor && i.end <= end && i.start <= i.end).sort((a, b) => a.start - b.start);
  for (const item of items) {
    if (item.start < cursor) continue;
    pushText(freeText(text.slice(cursor, item.start), true));
    blocks.push({ kind: "item", key: `${section.id}:${item.id}`, text: itemDisplayText(item), item });
    cursor = item.end;
  }
  pushText(freeText(text.slice(cursor, end), false));
  const first = blocks[0];
  if (dropLine !== null && first?.kind === "text") {
    const rest = withoutLine(first.text, dropLine);
    if (rest === "") blocks.shift();
    else blocks[0] = { ...first, text: rest };
  }
  return blocks;
}

/** The sections in text order: verbatim headings (the notetaker's own digest marked), text and item lines. */
export function viewSections(s: Pick<SummaryDetail, "text" | "sections" | "title" | "titleLine">): ViewSection[] {
  const title = summaryTitle(s);
  const dropLine = s.titleLine !== null && title !== null && s.titleLine.trim() === title ? s.titleLine : null;
  const sections: SummarySection[] = s.sections.length > 0 ? [...s.sections].sort((a, b) => a.start - b.start) : [{ id: "body", kind: "body", heading: null, derived: false, start: 0, end: s.text.length, items: [] }];
  const out: ViewSection[] = [];
  for (const section of sections) {
    const opening = section.kind === "preamble" || section.kind === "body";
    const blocks = sectionBlocks(s.text, section, opening ? dropLine : null);
    if (blocks.length === 0) continue;
    let heading: string | null = null;
    let headingKey: string | null = null;
    if (section.derived || section.kind === "tldr" || section.kind === "summary") headingKey = "view.tldrHeading";
    else if (section.kind === "preamble") headingKey = null;
    else if (section.kind !== "body" && section.heading !== null && section.heading.trim() !== "") heading = section.heading.trim();
    else headingKey = "view.textHeading";
    out.push({ id: section.id, kind: section.kind, heading, headingKey, derived: headingKey === "view.tldrHeading", blocks });
  }
  return out;
}

const DUE_ONLY = /^[ \t]*(?:due(?:[ \t]+date)?|deadline|fecha[ \t]+l[ií]mite|vencimiento|vence|plazo)[ \t]*:?[ \t]*/iu;

export function itemView(item: Pick<SummaryItem, "checked" | "owner" | "dueText" | "flags" | "text">) {
  const meta: TextRef[] = [];
  if (item.owner && item.owner.trim()) meta.push({ key: "view.owner", params: { owner: item.owner.trim() } });
  const due = item.dueText?.trim() ?? "";
  if (due) {
    const rest = item.text.replace(DUE_ONLY, "").replace(/[\s.,]+$/, "").trim();
    const dueOnly = rest !== item.text.trim() && rest.toLowerCase() === due.toLowerCase();
    if (!dueOnly) meta.push({ key: "view.due", params: { due } });
  }
  return {
    checkKey: item.checked === null ? null : item.checked ? "view.checkbox.done" : "view.checkbox.open",
    meta,
    warningKey: item.flags.includes("possible_instruction") ? "view.flag.possible_instruction" : null,
  };
}

export const hasPlainLinks = (s: Pick<SummaryDetail, "text" | "sections">) => s.sections.some((sec) => sec.items.some((i) => i.flags.includes("has_link"))) || /\bhttps?:\/\/|\bwww\./i.test(s.text);

export function looksTruncated(s: Pick<SummaryDetail, "text" | "sections" | "truncated">) {
  if (typeof s.truncated === "boolean") return s.truncated;
  return s.text.length >= SUMMARY_LIMITS.maxTextChars || s.sections.length >= SUMMARY_LIMITS.maxSections || s.sections.reduce((n, sec) => n + sec.items.length, 0) >= SUMMARY_LIMITS.maxItems;
}

/** "This summary is kept until ...": a filed or kept summary goes 365 days after it arrived. */
export function keptUntil(s: Pick<SummaryRow, "status" | "receivedAt">): Date | null {
  if (s.status !== "matched" && s.status !== "kept") return null;
  const at = Date.parse(s.receivedAt);
  return Number.isFinite(at) ? new Date(at + FILED_KEEP_DAYS * 86_400_000) : null;
}

/** The summaries filed under one meeting (one date of a series): one entry, the copies as tabs. */
export type SummaryGroup = { key: string; primary: SummaryRow; copies: SummaryRow[] };

export function summaryGroups(rows: readonly SummaryRow[]): SummaryGroup[] {
  const byKey = new Map<string, SummaryRow[]>();
  for (const row of rows) {
    const key = row.match ? `${row.match.meetingId}|${row.match.occurrenceDate ?? ""}` : `own|${row.summaryId}`;
    byKey.set(key, [...(byKey.get(key) ?? []), row]);
  }
  return [...byKey.entries()].map(([key, list]) => {
    const copies = [...list].sort((a, b) => (a.tier === "vendor_verified" ? 0 : 1) - (b.tier === "vendor_verified" ? 0 : 1) || a.receivedAt.localeCompare(b.receivedAt) || a.summaryId.localeCompare(b.summaryId));
    return { key, primary: copies[0], copies };
  });
}

export function copiesOf(items: readonly SummaryRow[] | null, summaryId: string): SummaryRow[] {
  if (!items) return [];
  return summaryGroups(items.filter((i) => i.status === "matched")).find((g) => g.copies.some((c) => c.summaryId === summaryId))?.copies ?? [];
}

/** A copy's tab: the notetaker's name, else the signing domain, else "Forwarded copy"; equal labels numbered. */
export function copyLabels(copies: readonly SummaryRow[]): TextRef[] {
  const base: TextRef[] = copies.map((c) => {
    const name = c.notetaker?.trim() || (c.tier === "vendor_verified" ? c.senderDomain : null);
    return name ? { key: "meeting.copyNamed", params: { name } } : { key: "meeting.copyForwarded" };
  });
  const id = (r: TextRef) => `${r.key}|${String(r.params?.name ?? "")}`;
  const totals = new Map<string, number>();
  for (const r of base) totals.set(id(r), (totals.get(id(r)) ?? 0) + 1);
  const seen = new Map<string, number>();
  return base.map((r) => {
    if ((totals.get(id(r)) ?? 0) < 2) return r;
    const n = (seen.get(id(r)) ?? 0) + 1;
    seen.set(id(r), n);
    return { key: `${r.key}Numbered`, params: { ...(r.params ?? {}), number: String(n) } };
  });
}

/* ---------- Choose a meeting ---------- */

/** The day the picker opens on: the date in the summary, else the day it arrived, else today. */
export function attachStartDay(t: Pick<AttachTarget, "summaryDate" | "receivedAt">, zone: string, now: Date) {
  if (t.summaryDate && isDayKey(t.summaryDate)) return t.summaryDate;
  const at = Date.parse(t.receivedAt);
  return dayKey(Number.isFinite(at) ? new Date(at) : now, zone);
}

/** The meetings of one day (series as that day's dates; cancelled ones offered and marked; deleted ones not). */
export function meetingsOnDay(meetings: readonly Meeting[], day: string, zone: string): Occurrence[] {
  if (!isDayKey(day)) return [];
  const from = fromZoned(day, "00:00", zone);
  const to = fromZoned(addDays(day, 1), "00:00", zone);
  return meetings
    .filter((m) => m.deletedAt === null)
    .flatMap((m) => occurrences(m, from, to))
    // a series whose rule could not be worked out shows once without its date: an attach would be refused
    .filter((o) => !o.meeting.recurrence || o.key !== "")
    .sort((a, b) => Number(b.meeting.allDay) - Number(a.meeting.allDay) || a.start.getTime() - b.start.getTime() || a.title.localeCompare(b.title));
}

export const isCurrentMeeting = (t: Pick<AttachTarget, "currentMeetingId" | "currentOccurrenceDate">, o: Occurrence) =>
  t.currentMeetingId !== null && o.meeting.id === t.currentMeetingId && (o.key === "" || (t.currentOccurrenceDate ?? null) === o.key);

/* ---------- Suggested tasks: entry points ---------- */

export const canReview = (item: Pick<SummaryRow, "status">, available: boolean) => available && (item.status === "matched" || item.status === "kept");

export function entryLabel(facts: ListCommitments | undefined): TextRef {
  return facts && facts.state === "ready" && facts.open > 0 ? { key: "commitments.entry.reviewCount", params: { count: facts.open } } : { key: "commitments.entry.review" };
}

export function entryFacts(facts: ListCommitments | undefined): TextRef[] {
  if (!facts) return [];
  const lines: TextRef[] = [];
  if (facts.state === "preparing") lines.push({ key: "commitments.entry.preparing" });
  else if (facts.state === "empty") lines.push({ key: "commitments.entry.empty" });
  else if (facts.state === "stale") lines.push({ key: "commitments.entry.stale" });
  if (facts.accepted > 0) lines.push({ key: "commitments.entry.added", params: { count: facts.accepted } });
  return lines;
}

/* ---------- Suggested tasks: owner, title, schedule (commitmentEditModel) ---------- */

export type OwnerChoice = { kind: "you" } | { kind: "named" } | { kind: "other"; name: string } | { kind: "nobody" };
export type Schedule = { dueDate: string | null; dueTime: string | null; reminderMinutesBefore: number | null };
export type Edit = { title?: string; owner?: OwnerChoice; schedule?: Schedule };
export type ReminderDefault = { kind: "tomorrow" } | { kind: "dayAfter" } | { kind: "nextMonday" } | { kind: "picked"; date: string; time: string } | { kind: "none" };

export const NO_SCHEDULE: Schedule = { dueDate: null, dueTime: null, reminderMinutesBefore: null };
export const DEFAULT_REMINDER: ReminderDefault = { kind: "tomorrow" };
/** Reminder choices in the editor (minutes before the due time; null = none), as the task editor. */
export const REMINDER_CHOICES: (number | null)[] = [null, 0, 5, 15, 30, 60, 1440];
export const DEFAULT_TIME = "09:00";
const STATED_TIME_REMINDER = 60;
/** The server pre-selects only from this confidence on. */
export const LOW_CONFIDENCE_BELOW = 60;

export const collapse = (v: string) => v.replace(/\s+/g, " ").trim();

export function defaultOwnerChoice(owner: CommitmentOwner | null): OwnerChoice {
  if (owner === null) return { kind: "nobody" };
  return owner.isUser ? { kind: "you" } : { kind: "named" };
}

export function ownerChoiceKinds(owner: CommitmentOwner | null): OwnerChoice["kind"][] {
  const kinds: OwnerChoice["kind"][] = ["you"];
  if (owner !== null && (!owner.isUser || owner.guess)) kinds.push("named");
  kinds.push("other", "nobody");
  return kinds;
}

const sameOwner = (a: OwnerChoice, b: OwnerChoice) => a.kind === b.kind && (a.kind !== "other" || collapse(a.name) === collapse((b as { name: string }).name));

export function sliceTitle(text: string, max: number = SUMMARY_LIMITS.maxTitleChars) {
  if (text.length <= max) return text;
  let cut = max;
  const code = text.charCodeAt(cut - 1);
  if (code >= 0xd800 && code <= 0xdbff) cut -= 1;
  return text.slice(0, cut);
}

export function ownerNameOf(choice: OwnerChoice, owner: CommitmentOwner | null): string | null {
  if (choice.kind === "named") return owner?.name ?? null;
  if (choice.kind === "other") {
    const name = collapse(choice.name);
    return name === "" ? null : sliceTitle(name, SUMMARY_LIMITS.maxOwnerChars);
  }
  return null;
}

function draftOwnerOf(choice: OwnerChoice, owner: CommitmentOwner | null): CommitmentDraft["owner"] {
  if (choice.kind === "you") return owner !== null ? { name: owner.name, isUser: true } : null;
  if (choice.kind === "nobody") return null;
  const name = ownerNameOf(choice, owner);
  return name === null ? null : { name, isUser: false };
}

const fold = (v: string) => {
  try {
    return v.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
  } catch {
    return v.toLowerCase();
  }
};
const isWordChar = (c: string) => /[0-9]/.test(c) || c.toLowerCase() !== c.toUpperCase();

/** "<owner>: <title>", unless the title already starts with the name (the server's rule). */
export function ownerPrefixedTitle(title: string, owner: string) {
  const name = collapse(owner);
  if (!name) return title;
  const ft = fold(title);
  const fn = fold(name);
  if (ft.startsWith(fn)) {
    const next = ft.charAt(fn.length);
    if (next === "" || !isWordChar(next)) return title;
  }
  return sliceTitle(`${name}: ${title}`).trim();
}

function retitleForOwner(title: string, owner: CommitmentOwner | null, choice: OwnerChoice) {
  const before = owner !== null && !owner.isUser ? owner.name : null;
  const after = ownerNameOf(choice, owner);
  if ((before ?? "").trim() === (after ?? "").trim()) return title;
  let next = title;
  if (before !== null && next.startsWith(`${before}: `)) next = next.slice(before.length + 2).trim();
  if (!next) return title;
  return after === null ? next : ownerPrefixedTitle(next, after);
}

export function editedTitle(s: { title: string; owner: CommitmentOwner | null }, edit: Edit | null | undefined) {
  if (edit?.title !== undefined) return edit.title;
  if (edit?.owner === undefined) return s.title;
  return retitleForOwner(s.title, s.owner, edit.owner);
}

export function normalizeSchedule(s: Schedule): Schedule {
  const dueTime = s.dueDate === null ? null : s.dueTime;
  return { dueDate: s.dueDate, dueTime, reminderMinutesBefore: dueTime === null ? null : s.reminderMinutesBefore };
}

export type EditErrors = { title?: "titleRequired" | "titleTooLong"; owner?: "ownerOtherRequired"; schedule?: "timeNeedsDate" | "reminderNeedsTime" };

export function validateEdit(input: { title: string; owner: OwnerChoice; schedule: Schedule }): EditErrors {
  const errors: EditErrors = {};
  const title = input.title.trim();
  if (!title) errors.title = "titleRequired";
  else if (title.length > SUMMARY_LIMITS.maxTitleChars) errors.title = "titleTooLong";
  if (input.owner.kind === "other" && !collapse(input.owner.name)) errors.owner = "ownerOtherRequired";
  if (input.schedule.dueTime !== null && input.schedule.dueDate === null) errors.schedule = "timeNeedsDate";
  else if (input.schedule.reminderMinutesBefore !== null && input.schedule.dueTime === null) errors.schedule = "reminderNeedsTime";
  return errors;
}

/** What the editor saves: only what differs from the suggestion (an untouched schedule keeps following the default). */
export function editFromSheet(input: { suggestion: { title: string; owner: CommitmentOwner | null }; previous: Edit | null; title: string; owner: OwnerChoice; schedule: Schedule; scheduleTouched: boolean }): Edit | null {
  const owner = sameOwner(input.owner, defaultOwnerChoice(input.suggestion.owner)) ? undefined : input.owner;
  const automatic = owner === undefined ? input.suggestion.title : retitleForOwner(input.suggestion.title, input.suggestion.owner, owner);
  const typed = sliceTitle(input.title.trim());
  const edit: Edit = {};
  if (typed !== automatic) edit.title = typed;
  if (owner !== undefined) edit.owner = owner.kind === "other" ? { kind: "other", name: ownerNameOf(owner, null) ?? "" } : owner;
  const schedule = input.scheduleTouched ? normalizeSchedule(input.schedule) : input.previous?.schedule;
  if (schedule !== undefined) edit.schedule = schedule;
  return edit.title === undefined && edit.owner === undefined && edit.schedule === undefined ? null : edit;
}

/* ---------- Suggested tasks: default reminders (the task zone) ---------- */

const usableZone = (zone: string | null | undefined) => (zone && isValidZone(zone) ? zone : "UTC");

/** The date and time a default choice means now (null for "No reminder"), on the zone's local calendar. */
export function reminderSlot(choice: ReminderDefault, now: Date, zone: string): { date: string; time: string } | null {
  if (choice.kind === "none") return null;
  if (choice.kind === "picked") return { date: choice.date, time: choice.time };
  const today = dayKey(now, usableZone(zone));
  if (choice.kind === "tomorrow") return { date: addDays(today, 1), time: DEFAULT_TIME };
  if (choice.kind === "dayAfter") return { date: addDays(today, 2), time: DEFAULT_TIME };
  // the first Monday after today (a week ahead on a Monday)
  const ahead = (1 - weekday(today) + 7) % 7 || 7;
  return { date: addDays(today, ahead), time: DEFAULT_TIME };
}

function instant(date: string, time: string, zone: string): number | null {
  try {
    const t = fromZoned(date, time, usableZone(zone)).getTime();
    return Number.isFinite(t) ? t : null;
  } catch {
    return null;
  }
}

export function isPickedPast(choice: ReminderDefault, now: Date, zone: string) {
  if (choice.kind !== "picked") return false;
  const at = instant(choice.date, choice.time, zone);
  return at === null || at <= now.getTime();
}

function reminderAhead(date: string, time: string, zone: string, preferred: number, now: Date): number | null {
  const at = instant(date, time, zone);
  if (at === null) return null;
  if (at - preferred * 60_000 > now.getTime()) return preferred;
  return at > now.getTime() ? 0 : null;
}

export function dueZone(due: CommitmentDue | null, deviceZone: string) {
  if (due && due.time !== null && due.zone !== null && isValidZone(due.zone)) return due.zone;
  return usableZone(deviceZone);
}

export function isDueOverdue(due: CommitmentDue | null, now: Date, deviceZone: string) {
  if (!due) return false;
  if (due.overdue) return true;
  return due.date < dayKey(now, dueZone(due, deviceZone));
}

/** A suggestion's schedule before any edit: a stated date and time reminds 60 minutes before, a date alone 9:00, no date the default. */
export function defaultSchedule(due: CommitmentDue | null, choice: ReminderDefault, now: Date, deviceZone: string): Schedule {
  if (due === null) {
    const slot = reminderSlot(choice, now, deviceZone);
    return slot === null ? NO_SCHEDULE : { dueDate: slot.date, dueTime: slot.time, reminderMinutesBefore: 0 };
  }
  const zone = dueZone(due, deviceZone);
  if (isDueOverdue(due, now, deviceZone)) return { dueDate: due.date, dueTime: due.time, reminderMinutesBefore: null };
  if (due.time !== null) return { dueDate: due.date, dueTime: due.time, reminderMinutesBefore: reminderAhead(due.date, due.time, zone, STATED_TIME_REMINDER, now) };
  const reminder = reminderAhead(due.date, DEFAULT_TIME, zone, 0, now);
  return reminder === null ? { dueDate: due.date, dueTime: null, reminderMinutesBefore: null } : { dueDate: due.date, dueTime: DEFAULT_TIME, reminderMinutesBefore: reminder };
}

export const usesDefaultReminder = (item: Pick<CommitmentItem, "due">, edit: Edit | null | undefined) => item.due === null && edit?.schedule === undefined;

export function draftFor(item: Pick<CommitmentItem, "title" | "owner" | "due">, edit: Edit | null | undefined, choice: ReminderDefault, now: Date, deviceZone: string): CommitmentDraft {
  const s = edit?.schedule ?? defaultSchedule(item.due, choice, now, deviceZone);
  return { title: editedTitle(item, edit).trim(), dueDate: s.dueDate, dueTime: s.dueTime, reminderMinutesBefore: s.reminderMinutesBefore, owner: draftOwnerOf(edit?.owner ?? defaultOwnerChoice(item.owner), item.owner) };
}

export type Labels = { date(day: string): string; time(hhmm: string): string };

export function reminderChoiceRef(choice: ReminderDefault, labels: Labels): TextRef {
  if (choice.kind === "picked") return { key: "commitments.reminder.choice.picked", params: { date: labels.date(choice.date), time: labels.time(choice.time) } };
  if (choice.kind === "none") return { key: "commitments.reminder.choice.none" };
  return { key: `commitments.reminder.choice.${choice.kind}`, params: { time: labels.time(DEFAULT_TIME) } };
}

/** "8 reminders tomorrow at 9:00": the selected suggestions sharing the default reminder, from two on. */
export function reminderGroupRef(c: Pick<Commitments, "items">, selection: readonly string[], edits: Readonly<Record<string, Edit>>, choice: ReminderDefault, labels: Labels): TextRef | null {
  const chosen = new Set(selection);
  const count = c.items.filter((i) => i.status === "open" && chosen.has(i.anchorId) && usesDefaultReminder(i, edits[i.anchorId])).length;
  if (count < 2) return null;
  const time = labels.time(choice.kind === "picked" ? choice.time : DEFAULT_TIME);
  if (choice.kind === "picked") return { key: "commitments.reminder.group.picked", params: { count, date: labels.date(choice.date), time } };
  if (choice.kind === "none") return { key: "commitments.reminder.group.none", params: { count } };
  return { key: `commitments.reminder.group.${choice.kind}`, params: { count, time } };
}

export const needsReminderDefault = (c: Pick<Commitments, "items">) => c.items.some((i) => i.status === "open" && i.due === null);

/* ---------- Suggested tasks: selection, footer, decide ---------- */

export const isOwnerGuess = (i: Pick<CommitmentItem, "owner" | "flags">) => i.owner?.guess === true || i.flags.includes("owner_guess");

/** Ticked when the list opens: pre-selected by the server, and never payment-like, instruction-like or a first-name guess. */
export const startsSelected = (i: CommitmentItem) => i.status === "open" && i.preselected && !isOwnerGuess(i) && !i.flags.includes("payment_like") && !i.flags.includes("possible_instruction");

export const initialSelection = (c: Pick<Commitments, "items">, readOnly: boolean) => (readOnly ? [] : c.items.filter(startsSelected).map((i) => i.anchorId));

export function reconcileSelection(selection: readonly string[], c: Pick<Commitments, "items">, readOnly: boolean) {
  if (readOnly) return [];
  const open = new Set(c.items.filter((i) => i.status === "open").map((i) => i.anchorId));
  return selection.filter((id) => open.has(id));
}

export const selectAllAnchors = (c: Pick<Commitments, "items" | "preselect">) =>
  c.preselect.selectAll ? c.items.filter((i) => i.status === "open" && !i.flags.includes("possible_instruction") && !isOwnerGuess(i)).map((i) => i.anchorId) : [];

export function footerOf(c: Pick<Commitments, "items" | "preselect">, selection: readonly string[]) {
  const open = c.items.filter((i) => i.status === "open");
  if (open.length === 0) return null;
  const chosen = new Set(selection);
  const count = open.filter((i) => chosen.has(i.anchorId)).length;
  return {
    label: count === open.length ? ({ key: "commitments.footer.acceptAll", params: { count } } as TextRef) : ({ key: "commitments.footer.acceptSelected", params: { count } } as TextRef),
    count,
    enabled: count > 0,
    hint: count === 0 ? ({ key: "commitments.footer.nothingSelected" } as TextRef) : null,
    showSelectAll: selectAllAnchors(c).some((id) => !chosen.has(id)),
    showClear: count > 0,
  };
}

const canAccept = (i: CommitmentItem) => i.status === "open" || (i.status === "accepted" && i.taskExists === false);

/** The accept decisions for the selection (or one "Add again"), computed at the click, each with its task. */
export function buildAccept(input: { items: readonly CommitmentItem[]; anchors: readonly string[]; edits: Readonly<Record<string, Edit>>; choice: ReminderDefault; now: Date; deviceZone: string }):
  | { ok: true; decisions: CommitmentDecision[]; drafts: Record<string, CommitmentDraft> }
  | { ok: false; reason: "nothing" | "pastPick" | "invalid" } {
  const wanted = new Set(input.anchors);
  const targets = input.items.filter((i) => wanted.has(i.anchorId) && canAccept(i));
  if (targets.length === 0) return { ok: false, reason: "nothing" };
  if (targets.length > SUMMARY_LIMITS.maxDecisionsPerCall) return { ok: false, reason: "invalid" };
  if (isPickedPast(input.choice, input.now, input.deviceZone) && targets.some((i) => usesDefaultReminder(i, input.edits[i.anchorId]))) return { ok: false, reason: "pastPick" };
  const decisions: CommitmentDecision[] = [];
  const drafts: Record<string, CommitmentDraft> = {};
  for (const item of targets) {
    const draft = draftFor(item, input.edits[item.anchorId], input.choice, input.now, input.deviceZone);
    const valid = draft.title.length > 0 && draft.title.length <= SUMMARY_LIMITS.maxTitleChars && (draft.dueTime === null || draft.dueDate !== null) && (draft.reminderMinutesBefore === null || draft.dueTime !== null);
    if (!valid) return { ok: false, reason: "invalid" };
    decisions.push({ anchorId: item.anchorId, decision: "accept", draft });
    drafts[item.anchorId] = draft;
  }
  return { ok: true, decisions, drafts };
}

/** What a decide answer says, from its results only ("Added" only when the server created the task). */
export function decideFeedback(results: readonly DecisionResult[], drafts: Readonly<Record<string, CommitmentDraft>> = {}): { messages: TextRef[]; tone: "ok" | "info"; changed: boolean } {
  const count = (o: DecisionResult["outcome"]) => results.filter((r) => r.outcome === o).length;
  const added = results.filter((r) => r.outcome === "added");
  const withReminder = added.filter((r) => (drafts[r.anchorId]?.reminderMinutesBefore ?? null) !== null).length;
  const messages: TextRef[] = [];
  if (added.length > 0) messages.push({ key: withReminder === added.length ? "commitments.result.added" : withReminder === 0 ? "commitments.result.addedNoReminder" : "commitments.result.addedSomeReminders", params: { count: added.length } });
  if (count("already_added")) messages.push({ key: "commitments.result.alreadyAdded", params: { count: count("already_added") } });
  if (count("dropped")) messages.push({ key: "commitments.result.dropped" });
  if (count("restored")) messages.push({ key: "commitments.result.restored" });
  if (count("removed")) messages.push({ key: "commitments.result.removed" });
  const changed = count("changed") > 0;
  if (changed) messages.push({ key: "commitments.result.changed" });
  if (count("not_open")) messages.push({ key: "commitments.result.notOpen", params: { count: count("not_open") } });
  return { messages, tone: added.length > 0 || count("removed") > 0 ? "ok" : "info", changed };
}

/** A decide that timed out or failed on the server may have been saved: never a plain "Try again". */
export function decideErrorKey(e: SummaryError) {
  if (e.code === "timeout" || e.reason === "upstream_error" || (e.reason === null && e.code === "unknown")) return "commitments.errors.decideUnconfirmed";
  if (e.reason === "not_found" || e.reason === "invalid_request") return `commitments.errors.${e.reason}`;
  return errorKey(e);
}

/** The text of a failed get or prepare. */
export function commitmentsErrorKey(e: SummaryError) {
  if (e.reason === "upstream_error" || e.reason === "not_found" || e.reason === "invalid_request" || e.reason === "quota_exceeded" || e.reason === "stale") return `commitments.errors.${e.reason}`;
  if (e.code === "offline" || e.code === "timeout") return `commitments.errors.${e.code}`;
  return e.reason ? `errors.${e.reason}` : "commitments.errors.generic";
}

/* ---------- Suggested tasks: what the page shows ---------- */

export type CommitmentsPhase = "loading" | "unavailable" | "gone" | "notFiled" | "error" | "preparingSelf" | "none" | "preparing" | "quota" | "staleNoList" | "empty" | "list";

export function commitmentsPhase(input: { available: boolean; state: CommitmentState | "loading" | "error"; hasData: boolean; error: SummaryError | null; preparingSelf: boolean; summaryStatus: SummaryRow["status"] | null; summaryGone: boolean }): CommitmentsPhase {
  if (!input.available || isUnavailableError(input.error)) return "unavailable";
  if (input.summaryStatus === "inbox") return "notFiled";
  if (input.summaryGone) return "gone";
  if (input.preparingSelf && !input.hasData) return "preparingSelf";
  const quota = input.error?.reason === "quota_exceeded";
  switch (input.state) {
    case "loading":
      return "loading";
    case "error":
      return quota ? "quota" : input.error?.reason === "not_found" ? "gone" : "error";
    case "none":
      return quota ? "quota" : "none";
    case "preparing":
      return "preparing";
    case "ready":
      return input.hasData ? "list" : "loading";
    case "empty":
      return input.hasData ? "empty" : "loading";
    case "stale":
      return input.hasData ? "list" : "staleNoList";
  }
}

export type OriginText = { source: TextRef; notes: TextRef[] };

/** Where the suggestions come from, always first. */
export function originText(c: Pick<Commitments, "mode" | "origin" | "preselect">, formatDate: (day: string) => string): OriginText {
  const base = c.mode === "ai" ? "commitments.origin.suggested" : "commitments.origin.asWritten";
  const { origin } = c;
  const date = origin.occurrenceDate ?? origin.localDate;
  const dateText = date ? formatDate(date) : "";
  let source: TextRef;
  if (c.preselect.reason === "not_addressed_to_you") source = { key: `${base}.notAddressed` };
  else if (origin.tier === "user_forwarded") source = origin.forwardedBy ? { key: `${base}.forwarded`, params: { address: origin.forwardedBy } } : { key: `${base}.forwardedNoAddress` };
  else if (origin.meetingTitle !== null) source = dateText ? { key: `${base}.meeting`, params: { meeting: origin.meetingTitle, date: dateText } } : { key: `${base}.meetingNoDate`, params: { meeting: origin.meetingTitle } };
  else source = dateText ? { key: `${base}.kept`, params: { date: dateText } } : { key: `${base}.keptNoDate` };
  return { source, notes: [{ key: "commitments.origin.notAttended" }, { key: c.mode === "ai" ? "commitments.origin.aiWritten" : "commitments.origin.asWrittenLine" }] };
}

export function bannerRefs(c: Pick<Commitments, "preselect" | "origin" | "truncated" | "meetingChanged">): TextRef[] {
  const out: TextRef[] = [];
  const reason = c.preselect.reason;
  if (reason === "forwarded") out.push(c.origin.forwardedBy ? { key: "commitments.banner.forwarded", params: { address: c.origin.forwardedBy } } : { key: "commitments.banner.forwardedNoAddress" });
  else if (reason) out.push({ key: `commitments.banner.${reason}` });
  if (c.truncated) out.push({ key: "commitments.banner.truncated" });
  if (c.meetingChanged) out.push({ key: "commitments.banner.meetingChanged" });
  return out;
}

export function headerRefs(c: Pick<Commitments, "items">): TextRef[] {
  const open = c.items.filter((i) => i.status === "open").length;
  const accepted = c.items.filter((i) => i.status === "accepted").length;
  const refs: TextRef[] = [{ key: "commitments.header.count", params: { count: c.items.length } }];
  if (open > 0 && open < c.items.length) refs.push({ key: "commitments.header.open", params: { count: open } });
  if (accepted > 0) refs.push({ key: "commitments.header.added", params: { count: accepted } });
  return refs;
}

const CHIP_FLAGS: CommitmentFlag[] = ["payment_like", "possible_instruction", "owner_guess", "similar_added", "suggested", "checklist", "has_link", "truncated"];
const WARNING_FLAGS = new Set<CommitmentFlag>(["payment_like", "possible_instruction", "owner_guess"]);
const REASON_FLAGS: CommitmentFlag[] = ["possible_instruction", "payment_like", "suggested", "checklist", "similar_added", "owner_guess", "has_link", "truncated"];

export type CardStatus = "open" | "accepted" | "removed" | "dropped";
export type CardView = {
  anchorId: string;
  title: string;
  quote: string;
  section: TextRef | null;
  owner: TextRef;
  ownerNote: TextRef | null;
  due: TextRef[];
  chips: { label: TextRef; warning: boolean }[];
  reason: TextRef | null;
  edited: boolean;
  status: CardStatus;
  via: TextRef | null;
};

export const cardStatusOf = (i: Pick<CommitmentItem, "status" | "taskExists">): CardStatus => (i.status === "dropped" ? "dropped" : i.status === "accepted" ? (i.taskExists === false ? "removed" : "accepted") : "open");

function ownerRef(item: Pick<CommitmentItem, "owner" | "flags">, edit: Edit | null | undefined): TextRef {
  const choice = edit?.owner;
  if (choice) {
    if (choice.kind === "you") return { key: "commitments.owner.you" };
    if (choice.kind === "named") return item.owner ? { key: "commitments.owner.named", params: { name: item.owner.name } } : { key: "commitments.owner.none" };
    if (choice.kind === "other") return { key: "view.owner", params: { owner: ownerNameOf(choice, item.owner) ?? "" } };
    return { key: "commitments.owner.none" };
  }
  if (!item.owner) return { key: "commitments.owner.none" };
  if (isOwnerGuess(item)) return { key: "commitments.owner.guess", params: { name: item.owner.name } };
  return item.owner.isUser ? { key: "commitments.owner.you" } : { key: "commitments.owner.named", params: { name: item.owner.name } };
}

function scheduleRefs(s: Schedule, labels: Labels): TextRef[] {
  if (s.dueDate === null) return [{ key: "commitments.due.noReminder" }];
  const date = labels.date(s.dueDate);
  const refs: TextRef[] = [s.dueTime === null ? { key: "commitments.due.date", params: { date } } : { key: "commitments.due.dateTime", params: { date, time: labels.time(s.dueTime) } }];
  if (s.reminderMinutesBefore === null) refs.push({ key: "commitments.due.noReminder" });
  return refs;
}

export function dueRefs(input: { item: Pick<CommitmentItem, "due">; edit: Edit | null | undefined; choice: ReminderDefault; now: Date; deviceZone: string; labels: Labels }): TextRef[] {
  const { item, edit, labels } = input;
  if (edit?.schedule !== undefined) return scheduleRefs(edit.schedule, labels);
  const due = item.due;
  if (due === null) {
    if (input.choice.kind === "none") return [{ key: "commitments.due.noDate" }, { key: "commitments.due.noReminder" }];
    return [{ key: "commitments.due.noDateReminder", params: { when: reminderChoiceRef(input.choice, labels) } }];
  }
  const date = labels.date(due.date);
  if (isDueOverdue(due, input.now, input.deviceZone)) {
    return due.quote !== null ? [{ key: "commitments.due.overdueQuote", params: { quote: due.quote } }] : [{ key: "commitments.due.overdue", params: { date } }, { key: "commitments.due.noReminderUntilPick" }];
  }
  const noReminder: TextRef[] = defaultSchedule(due, input.choice, input.now, input.deviceZone).reminderMinutesBefore === null ? [{ key: "commitments.due.noReminderUntilPick" }] : [];
  if (due.time !== null) {
    const timeText = labels.time(due.time);
    const time: TextParam = due.zone !== null && due.zone !== input.deviceZone ? { key: "commitments.due.meetingTime", params: { time: timeText, zone: due.zone } } : timeText;
    const refs: TextRef[] = [{ key: "commitments.due.dateTime", params: { date, time } }];
    if (due.quote !== null) refs.push({ key: "commitments.due.says", params: { quote: due.quote } });
    return [...refs, ...noReminder];
  }
  return [due.quote !== null ? { key: "commitments.due.withQuote", params: { date, quote: due.quote } } : { key: "commitments.due.date", params: { date } }, ...noReminder];
}

export function cardView(input: { item: CommitmentItem; edit: Edit | null | undefined; choice: ReminderDefault; now: Date; deviceZone: string; labels: Labels }): CardView {
  const { item, edit } = input;
  const status = cardStatusOf(item);
  const choice = edit?.owner ?? defaultOwnerChoice(item.owner);
  const otherName = choice.kind === "named" || choice.kind === "other" ? ownerNameOf(choice, item.owner) : null;
  const overdue = status === "open" && edit?.schedule === undefined && isDueOverdue(item.due, input.now, input.deviceZone);
  const chips: CardView["chips"] = [];
  if (status === "open") {
    if (overdue) chips.push({ label: { key: "commitments.chip.overdue" }, warning: true });
    for (const flag of CHIP_FLAGS) if (item.flags.includes(flag)) chips.push({ label: { key: `commitments.chip.${flag}` }, warning: WARNING_FLAGS.has(flag) });
    if (item.confidence !== null && item.confidence < LOW_CONFIDENCE_BELOW) chips.push({ label: { key: "commitments.chip.lowConfidence" }, warning: false });
  }
  let reason: TextRef | null = null;
  if (item.status === "open") {
    const flag = REASON_FLAGS.find((f) => item.flags.includes(f));
    if (flag) reason = { key: `commitments.reason.${flag}` };
    else if (isOwnerGuess(item)) reason = { key: "commitments.reason.owner_guess" };
    else if (item.confidence !== null && item.confidence < LOW_CONFIDENCE_BELOW) reason = { key: "commitments.reason.lowConfidence" };
  }
  return {
    anchorId: item.anchorId,
    title: status === "open" ? editedTitle(item, edit) : item.title,
    quote: item.quote,
    section: item.sectionHeading !== null ? { key: "commitments.card.section", params: { heading: item.sectionHeading } } : null,
    owner: status === "open" ? ownerRef(item, edit) : ownerRef(item, null),
    ownerNote: status === "open" && otherName !== null && edit?.title === undefined && !(edit?.owner === undefined && isOwnerGuess(item)) ? { key: "commitments.owner.followUp", params: { name: otherName } } : null,
    due: status === "open" ? dueRefs(input) : [],
    chips,
    reason,
    edited: status === "open" && !!edit && (edit.title !== undefined || edit.owner !== undefined || edit.schedule !== undefined),
    status,
    via: status === "accepted" && item.via !== null ? { key: item.via === "whatsapp" ? "commitments.card.via.whatsapp" : "commitments.card.via.app" } : null,
  };
}

export const hasOpenEdits = (c: Pick<Commitments, "items"> | null, edits: Readonly<Record<string, Edit>>) => !!c && c.items.some((i) => i.status === "open" && edits[i.anchorId] !== undefined);
