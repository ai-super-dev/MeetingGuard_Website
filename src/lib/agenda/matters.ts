"use client";

/*
 * The AI executive assistant on the web agenda (A6): the same matters as in the
 * app, on the same account.
 *
 * - Reading: the owner's matters and their emails come straight from Firestore
 *   (owner read only; the server writes them), live, so whatever happens in
 *   the app shows here at once. A matter's cards, proposed tasks and timeline
 *   come from matterView, exactly as the app gets them, and are read again
 *   whenever the matter changes.
 * - Every action calls the app's matter functions, so the server keeps every
 *   check: the tester list, the consent, the limits, and the hash of the exact
 *   draft the owner read. A card or draft decided in the app and on the web at
 *   the same time is done once: the second call gets the first one's result.
 * - Nothing typed is logged.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { LIVE, MATTERS_ENABLED } from "./config";

/* ---------- Shapes (the app's contract, read leniently) ---------- */

export type Lang = "en" | "es";
export type MatterStatus = "draft" | "active" | "paused" | "done" | "cancelled";
export type Slot = { start: string; end: string };

/** A matter in the list (from its Firestore record). */
export type MatterItem = {
  id: string;
  status: MatterStatus;
  title: string;
  createdAt: string;
  updatedAt: string;
  pendingApprovals: number;
  meeting: Slot | null;
  contacts: string[];
  /** The contacts' addresses, to tell their emails from the assistant's. */
  contactEmails: string[];
  /** The addresses that bounced (never emailed again). */
  bounced: string[];
  /** When the emails' texts were deleted after the retention period. */
  purgedAt: string | null;
  /** The contacts with their addresses (a name may be empty), to say whom an email of the owner reached. */
  contactList: { name: string; email: string }[];
  /** The booked meeting's own record in the agenda, when the server named it ("See in calendar" opens it). */
  meetingId: string | null;
  /** The owner gets a copy of every email (mandate.copyOwner "cc"). */
  copy: boolean;
  /** The first email could not be confirmed because the address refused it (so no copy arrived either). */
  firstSendInactive: boolean;
};

export type DraftEmail = { to: string[]; cc: string[]; subject: string; text: string };

export type Card = {
  id: string;
  kind: string;
  status: string;
  reason: string | null;
  quote: string | null;
  from: string | null;
  draft: DraftEmail | null;
  draftHash: string | null;
  guardFlags: string[];
  createdAt: string;
  slot: Slot | null;
  /** A time card without a clock time: the day the contact asked for ("YYYY-MM-DD", the matter's zone). */
  day: string | null;
  /** "failed" on a waiting email card: its last send failed and it is back to be sent again. */
  sendOutcome: SendOutcome | null;
};

export type Proposal = { id: string; quote: string; title: string; due: { date: string; time: string | null } | null };
export type TimelineEvent = { type: string; at: string; detail: string };

export type MatterPage = {
  matter: { id: string; status: MatterStatus; title: string; pendingApprovals: number; meeting: Slot | null; contacts: string[] };
  approvals: Card[];
  proposals: Proposal[];
  events: TimelineEvent[];
  /** The matter's own address: an email forwarded there joins the matter. */
  address: string | null;
  /** The first email did not go out: failed (try again with this hash) or unknown (never sent again). */
  firstSend: { state: "failed" | "unknown"; draftHash: string | null } | null;
};

export type MatterDraft = {
  matterId: string;
  status: MatterStatus;
  title: string;
  readBack: string;
  questions: string[];
  firstEmail: { from: string; to: string[]; cc: string[]; subject: string; text: string } | null;
  draftHash: string | null;
  letThemKnow: boolean;
  /** "Watch a thread": the email the owner forwarded, which the first email answers (someone else's words). */
  forwarded: { fromName: string | null; fromEmail: string | null; subject: string; text: string } | null;
};

export type SendOutcome = "sent" | "sending" | "failed" | "unknown";
export type ConfirmResult = { outcome: SendOutcome; inactiveRecipient: boolean };
export type DecideResult = { status: string; outcome: SendOutcome | null; matterStatus: MatterStatus };
/** other: the words are not about the matters (the server answers with no text; the panel says so). */
export type AskIntent = "status" | "pause" | "resume" | "cancel" | "change" | "new_matter" | "unclear" | "move_meeting" | "message" | "briefing" | "other";
export type AskReply = { intent: AskIntent; matterId: string | null; title: string | null; answer: string };
export type MessageResult = { id: string | null; question: string | null };
export type MoveResult = { slot: Slot | null; free: boolean; moved: boolean; question: string | null };
export type AssistantSettings = {
  consent: { version: number; at: string } | null;
  consentVersion: number;
  prefs: MatterPrefs;
  /** The assistant's own address (forwards for "Watch a thread" go here). */
  address: string;
  /** Matters running (active or paused), for "also change my running matters". */
  openMatters: number;
};

/** The owner's assistant settings (the app's matterPrefs; the server checks every value again). */
export type MatterPrefs = {
  followUpEveryDays: number;
  /** 0: no follow-ups unless the owner asks for them. */
  followUpMaxCount: number;
  workStart: string;
  workEnd: string;
  /** 0 Sunday to 6 Saturday. */
  workDays: number[];
  emailLanguage: "auto" | "en" | "es";
  signature: string;
  copyOwner: "cc" | "daily_summary";
  /** null: the assistant asks. */
  defaultDays: number | null;
  meetingMinutes: number;
  sendFrom: "mailbox" | "assistant";
  /** 0: none. */
  briefingMinutes: number;
  summaryTime: string;
};

/** The app's DEFAULT_MATTER_PREFS. */
export const DEFAULT_PREFS: MatterPrefs = {
  followUpEveryDays: 2,
  followUpMaxCount: 3,
  workStart: "09:00",
  workEnd: "18:00",
  workDays: [1, 2, 3, 4, 5],
  emailLanguage: "auto",
  signature: "",
  copyOwner: "cc",
  defaultDays: null,
  meetingMinutes: 30,
  sendFrom: "mailbox",
  briefingMinutes: 30,
  summaryTime: "08:00",
};

export const SIGNATURE_CHARS = 120;
const HHMM = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** The same checks as the app's matterPrefsSchema, before anything is sent. */
export function prefsValid(p: MatterPrefs) {
  const int = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;
  return (
    int(p.followUpEveryDays, 1, 14) &&
    int(p.followUpMaxCount, 0, 10) &&
    HHMM.test(p.workStart) &&
    HHMM.test(p.workEnd) &&
    p.workStart < p.workEnd &&
    p.workDays.length >= 1 &&
    new Set(p.workDays).size === p.workDays.length &&
    p.workDays.every((d) => int(d, 0, 6)) &&
    p.signature.length <= SIGNATURE_CHARS &&
    !/[\r\n]/.test(p.signature) &&
    (p.defaultDays === null || int(p.defaultDays, 1, 90)) &&
    int(p.meetingMinutes, 5, 480) &&
    int(p.briefingMinutes, 0, 240) &&
    HHMM.test(p.summaryTime)
  );
}

/** The usage meter: this month's allowance and today's limits. */
export type Used = { used: number; limit: number };
export type MatterUsageMeter = {
  month: string;
  resetsAt: string;
  matters: Used;
  emails: Used;
  voiceMinutes: Used;
  today: { drafts: Used; sends: Used; capReached: boolean };
};

/** The owner's Microsoft mailbox (connecting it stays in the app: its sign-in returns to the app). */
export type MailboxStatus = { available: boolean; connected: boolean; address: string | null };

/** "Watch a thread": an email the owner forwarded from their mailbox, waiting for them. */
export type WatchItem = { id: string; fromName: string | null; fromEmail: string | null; subject: string; preview: string; receivedAt: string; drafted: boolean };
export type WatchList = { available: boolean; address: string | null; items: WatchItem[] };

/** One email of a matter's thread. */
export type MatterEmail = {
  id: string;
  direction: "outbound" | "inbound";
  /** sending, sent, test (accepted, delivered to nobody), failed, received. */
  status: string;
  from: { name: string | null; email: string };
  to: string[];
  cc: string[];
  subject: string;
  text: string;
  at: string;
  /** The owner added it by forwarding it to the matter's address. */
  forwarded: boolean;
  autoReply: boolean;
  attachments: string[];
  senderRole: "contact" | "owner" | "other" | null;
};

/** The consent text this page shows (the app's version 1, word for word). */
export const CONSENT_VERSION = 1;
/** As the app: a matter call may wait for the model and the email service. */
const CALL_MS = 70_000;
export const REQUEST_CHARS = 2000;
export const ANSWER_CHARS = 1000;
/** Longest text the natural voice reads (matterSpeak, MATTER_SPEAK_MAX_CHARS). */
export const SPEAK_CHARS = 1200;
/** The newest emails of a thread that are shown. */
const THREAD_MAX = 150;
/** How long a matter's page waits for its live record before it reads once by itself (offline: it then says so). */
const FIRST_READ_MS = 10_000;

const STATUSES: readonly MatterStatus[] = ["draft", "active", "paused", "done", "cancelled"];
const OUTCOMES: readonly SendOutcome[] = ["sent", "sending", "failed", "unknown"];
const INTENTS: readonly AskIntent[] = ["status", "pause", "resume", "cancel", "change", "new_matter", "unclear", "move_meeting", "message", "briefing", "other"];
const LOCAL_DAY = /^\d{4}-\d{2}-\d{2}$/;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const strOrNull = (v: unknown) => (typeof v === "string" ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

/** One line of the morning digest: about a request (matterId) or general (null). */
export type DigestItem = { matterId: string | null; title: string; text: string };
export const DIGEST_PARTS = ["needsYou", "moved", "followUps", "meetings"] as const;
export type DigestPart = (typeof DIGEST_PARTS)[number];
/** `spoken`: the whole digest as one text, for "Read aloud". */
export type Digest = { needsYou: number; sections: Record<DigestPart, DigestItem[]>; spoken: string };

function toDigest(r: Raw): Digest {
  const sections = obj(r.sections);
  const items = (v: unknown): DigestItem[] =>
    (Array.isArray(v) ? v : []).map((x) => obj(x)).map((x) => ({ matterId: strOrNull(x.matterId), title: str(x.title), text: str(x.text) }));
  return {
    needsYou: num(r.needsYou),
    sections: { needsYou: items(sections.needsYou), moved: items(sections.moved), followUps: items(sections.followUps), meetings: items(sections.meetings) },
    spoken: str(r.spoken),
  };
}

/** Whether the digest says anything. */
export const digestHasNews = (d: Digest) => d.needsYou > 0 || DIGEST_PARTS.some((k) => d.sections[k].length > 0);

function slotOf(v: unknown): Slot | null {
  const s = obj(v);
  return typeof s.start === "string" && typeof s.end === "string" ? { start: s.start, end: s.end } : null;
}

function emailOf(v: unknown): DraftEmail | null {
  if (!v || typeof v !== "object") return null;
  const e = obj(v);
  return { to: strings(e.to), cc: strings(e.cc), subject: str(e.subject), text: str(e.text) };
}

/** A matter's Firestore record, as the list shows it. */
export function toMatterItem(id: string, data: Raw): MatterItem {
  const mandate = obj(data.mandate);
  const contacts = Array.isArray(mandate.contacts) ? mandate.contacts.map(obj) : [];
  return {
    id,
    status: oneOf(data.status, STATUSES, "draft"),
    title: str(data.title),
    createdAt: str(data.createdAt),
    updatedAt: str(data.updatedAt),
    pendingApprovals: num(data.pendingApprovals),
    meeting: slotOf(data.booking),
    contacts: contacts.map((c) => str(c.name)).filter(Boolean),
    contactEmails: contacts.map((c) => str(c.email).toLowerCase()).filter(Boolean),
    bounced: strings(data.bouncedRecipients).map((x) => x.toLowerCase()),
    purgedAt: strOrNull(data.purgedAt),
    contactList: contacts.map((c) => ({ name: str(c.name), email: str(c.email) })).filter((c) => c.name || c.email),
    meetingId: strOrNull(obj(data.booking).meetingId),
    copy: mandate.copyOwner === "cc",
    firstSendInactive: data.firstSendUnknownCause === "inactive_recipient",
  };
}

export function toEmail(id: string, data: Raw): MatterEmail {
  const from = obj(data.from);
  const auth = obj(data.auth);
  return {
    id,
    direction: data.direction === "inbound" ? "inbound" : "outbound",
    status: str(data.status),
    from: { name: strOrNull(from.name), email: str(from.email) },
    to: strings(data.to),
    cc: strings(data.cc),
    subject: str(data.subject),
    text: str(data.text),
    at: str(data.at),
    forwarded: auth.reason === "forwarded_by_owner",
    autoReply: data.autoReply === true,
    attachments: Array.isArray(data.attachments) ? data.attachments.map((x) => str(obj(x).name)).filter(Boolean) : [],
    senderRole: data.senderRole === "contact" || data.senderRole === "owner" || data.senderRole === "other" ? data.senderRole : null,
  };
}

function toDraft(v: unknown): MatterDraft {
  const d = obj(v);
  const first = d.firstEmail && typeof d.firstEmail === "object" ? obj(d.firstEmail) : null;
  const forwarded = d.forwarded && typeof d.forwarded === "object" ? obj(d.forwarded) : null;
  return {
    forwarded: forwarded ? { fromName: strOrNull(forwarded.fromName), fromEmail: strOrNull(forwarded.fromEmail), subject: str(forwarded.subject), text: str(forwarded.text) } : null,
    matterId: str(d.matterId),
    status: oneOf(d.status, STATUSES, "draft"),
    title: str(d.title),
    readBack: str(d.readBack),
    questions: strings(d.questions),
    firstEmail: first ? { from: str(first.from), to: strings(first.to), cc: strings(first.cc), subject: str(first.subject), text: str(first.text) } : null,
    draftHash: strOrNull(d.draftHash),
    letThemKnow: d.letThemKnow === true,
  };
}

function toPrefs(v: unknown): MatterPrefs {
  const p = obj(v);
  const d = DEFAULT_PREFS;
  const n = (x: unknown, fallback: number) => (typeof x === "number" && Number.isInteger(x) ? x : fallback);
  const hhmm = (x: unknown, fallback: string) => (typeof x === "string" && HHMM.test(x) ? x : fallback);
  const days = Array.isArray(p.workDays) ? p.workDays.filter((x): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 6) : [];
  return {
    followUpEveryDays: n(p.followUpEveryDays, d.followUpEveryDays),
    followUpMaxCount: n(p.followUpMaxCount, d.followUpMaxCount),
    workStart: hhmm(p.workStart, d.workStart),
    workEnd: hhmm(p.workEnd, d.workEnd),
    workDays: days.length ? [...new Set(days)] : d.workDays,
    emailLanguage: oneOf(p.emailLanguage, ["auto", "en", "es"] as const, d.emailLanguage),
    signature: str(p.signature, d.signature),
    copyOwner: oneOf(p.copyOwner, ["cc", "daily_summary"] as const, d.copyOwner),
    defaultDays: p.defaultDays === null ? null : n(p.defaultDays, 0) || d.defaultDays,
    meetingMinutes: n(p.meetingMinutes, d.meetingMinutes),
    sendFrom: oneOf(p.sendFrom, ["mailbox", "assistant"] as const, d.sendFrom),
    briefingMinutes: n(p.briefingMinutes, d.briefingMinutes),
    summaryTime: hhmm(p.summaryTime, d.summaryTime),
  };
}

function toSettings(r: Raw): AssistantSettings {
  const consent = r.consent && typeof r.consent === "object" ? obj(r.consent) : null;
  return {
    consent: consent ? { version: num(consent.version), at: str(consent.at) } : null,
    consentVersion: num(r.consentVersion) || CONSENT_VERSION,
    prefs: toPrefs(r.prefs),
    address: str(r.address),
    openMatters: num(r.openMatters),
  };
}

function toUsed(v: unknown): Used {
  const u = obj(v);
  return { used: num(u.used), limit: num(u.limit) };
}

function toUsage(r: Raw): MatterUsageMeter {
  const today = obj(r.today);
  return {
    month: str(r.month),
    resetsAt: str(r.resetsAt),
    matters: toUsed(r.matters),
    emails: toUsed(r.emails),
    voiceMinutes: toUsed(r.voiceMinutes),
    today: { drafts: toUsed(today.drafts), sends: toUsed(today.sends), capReached: today.capReached === true },
  };
}

function toMailbox(r: Raw): MailboxStatus {
  return { available: r.available === true, connected: r.connected === true, address: strOrNull(r.address) };
}

function toWatch(r: Raw): WatchList {
  return {
    available: r.available === true,
    address: strOrNull(r.address),
    items: (Array.isArray(r.items) ? r.items : [])
      .map((x) => {
        const w = obj(x);
        return {
          id: str(w.watchId),
          fromName: strOrNull(w.fromName),
          fromEmail: strOrNull(w.fromEmail),
          subject: str(w.subject),
          preview: str(w.preview),
          receivedAt: str(w.receivedAt),
          drafted: w.drafted === true,
        };
      })
      .filter((w) => WATCH_ID.test(w.id)),
  };
}

const WATCH_ID = /^[a-f0-9]{40}$/;

function toPage(v: unknown): MatterPage | null {
  if (!v || typeof v !== "object") return null;
  const p = obj(v);
  const m = obj(p.matter);
  const first = p.firstSend && typeof p.firstSend === "object" ? obj(p.firstSend) : null;
  return {
    matter: {
      id: str(m.matterId),
      status: oneOf(m.status, STATUSES, "active"),
      title: str(m.title),
      pendingApprovals: num(m.pendingApprovals),
      meeting: slotOf(m.meeting),
      contacts: strings(m.contacts),
    },
    approvals: (Array.isArray(p.approvals) ? p.approvals : []).map((x) => {
      const c = obj(x);
      return {
        id: str(c.id),
        kind: str(c.kind),
        status: str(c.status),
        reason: strOrNull(c.reason),
        quote: strOrNull(c.quote),
        from: strOrNull(c.from),
        draft: emailOf(c.draft),
        draftHash: strOrNull(c.draftHash),
        guardFlags: strings(c.guardFlags),
        createdAt: str(c.createdAt),
        slot: slotOf(c.slot),
        day: typeof c.day === "string" && LOCAL_DAY.test(c.day) ? c.day : null,
        sendOutcome: c.sendOutcome === null || c.sendOutcome === undefined ? null : oneOf(c.sendOutcome, OUTCOMES, "unknown"),
      };
    }),
    proposals: (Array.isArray(p.proposals) ? p.proposals : []).map((x) => {
      const c = obj(x);
      const due = c.due && typeof c.due === "object" ? obj(c.due) : null;
      return { id: str(c.id), quote: str(c.quote), title: str(c.title), due: due && typeof due.date === "string" ? { date: due.date, time: strOrNull(due.time) } : null };
    }),
    events: (Array.isArray(p.events) ? p.events : []).map((x) => {
      const e = obj(x);
      return { type: str(e.type), at: str(e.at), detail: str(e.detail) };
    }),
    address: strOrNull(p.address),
    firstSend: first && (first.state === "failed" || first.state === "unknown") ? { state: first.state, draftHash: strOrNull(first.draftHash) } : null,
  };
}

/* ---------- Errors ---------- */

/**
 * A failed matter call: the server's reason (and limit) when it gave one, and
 * for a refusal (not_allowed) why it refused, when the server says so
 * (the contract's MATTER_REFUSAL_WHYS: slot_busy, slot_passed, not_active,
 * already_booked, first_email_not_sent, meeting_missing).
 */
export class MatterError extends Error {
  constructor(
    readonly reason: string | null,
    readonly limit: string | null,
    readonly code: string,
    readonly why: string | null = null,
  ) {
    super(reason ?? code);
  }
}

function toMatterError(error: unknown): MatterError {
  if (error instanceof MatterError) return error;
  const e = obj(error);
  const details = obj(e.details);
  return new MatterError(strOrNull(details.reason), strOrNull(details.limit), str(e.code, "unknown"), strOrNull(details.why));
}

/**
 * Whether a failed decision means the card (or task) on screen is no longer
 * what the server has: it was decided elsewhere, it expired, or the matter
 * changed. The page then reads itself again, so a dead card does not stay.
 */
export const isStaleDecision = (error: unknown) =>
  error instanceof MatterError && (error.reason === "invalid_request" || error.reason === "not_allowed" || error.reason === "stale_draft" || error.reason === "not_found");

/* ---------- Calls (the app's matter functions) ---------- */

const remote = () => import("./firebase");

/** Whether this build shows the assistant at all. */
export const assistantShown = () => MATTERS_ENABLED && LIVE;

async function call(name: string, data: unknown): Promise<Raw> {
  if (!assistantShown()) throw new MatterError("not_configured", null, "not_configured");
  try {
    return obj(await (await remote()).callMatter(name, data, CALL_MS));
  } catch (error) {
    throw toMatterError(error);
  }
}

export const matters = {
  settings: async (): Promise<AssistantSettings> => toSettings(await call("matterSettings", { action: "get" })),
  giveConsent: async (timeZone: string): Promise<void> => {
    await call("matterSettings", { action: "consent", version: CONSENT_VERSION, timeZone });
  },
  /** applyToOpen: the follow-ups and the copy rule change on the running matters too. */
  saveSettings: async (prefs: MatterPrefs, timeZone: string, applyToOpen: boolean): Promise<{ settings: AssistantSettings; applied: number }> => {
    const r = await call("matterSettings", { action: "save", prefs, timeZone, ...(applyToOpen ? { applyToOpen: true } : {}) });
    return { settings: toSettings(r), applied: num(r.applied) };
  },
  usage: async (): Promise<MatterUsageMeter> => toUsage(await call("matterUsage", {})),
  /** The morning digest of the Good morning screen (A8): written by code on the server, never by the model. */
  digest: async (language: Lang, timeZone: string): Promise<Digest> => toDigest(await call("matterDigest", { language, timeZone })),
  mailbox: async (): Promise<MailboxStatus> => toMailbox(await call("matterMailbox", { action: "status" })),
  disconnectMailbox: async (): Promise<MailboxStatus> => toMailbox(await call("matterMailbox", { action: "disconnect" })),
  /**
   * W4: Microsoft's sign-in for the mailbox, coming back to `returnTo` (a page
   * of the web app) with "#mailbox=..." after it. The address to open, or null.
   */
  connectMailbox: async (language: Lang, returnTo: string): Promise<{ status: MailboxStatus; authUrl: string | null }> => {
    const r = await call("matterMailbox", { action: "connect", language, returnTo });
    const authUrl = typeof r.authUrl === "string" && r.authUrl.startsWith("https://") ? r.authUrl : null;
    return { status: toMailbox(r), authUrl };
  },
  /** W4: the code the sign-in came back with, used once by the same account. */
  completeMailbox: async (completion: string): Promise<{ status: MailboxStatus; completed: "connected" | "expired" | "not_allowed" | "failed" }> => {
    const r = await call("matterMailbox", { action: "complete", completion });
    return { status: toMailbox(r), completed: oneOf(r.completed, ["connected", "expired", "not_allowed", "failed"] as const, "failed") };
  },
  watchList: async (): Promise<WatchList> => toWatch(await call("matterWatch", { action: "list" })),
  /** One model call: the draft that answers the forwarded email (asked again, the same draft). */
  watchDraft: async (watchId: string, language: Lang, timeZone: string): Promise<{ list: WatchList; draft: MatterDraft | null }> => {
    const r = await call("matterWatch", { action: "draft", watchId, language, timeZone });
    return { list: toWatch(r), draft: r.draft && typeof r.draft === "object" ? toDraft(r.draft) : null };
  },
  watchDismiss: async (watchId: string): Promise<WatchList> => toWatch(await call("matterWatch", { action: "dismiss", watchId })),
  /** `source` "voice" when the owner said it (W4), as the app sends. */
  draft: async (text: string, language: Lang, timeZone: string, source: "text" | "voice" = "text") => toDraft(await call("matterDraft", { text: text.trim(), source, language, timeZone })),
  /**
   * The natural voice (W4, the app's "Natural voice (test)"): the server's text-to-speech of one
   * answer (up to SPEAK_CHARS), as an MP3. It counts voice minutes; it may be off on the server.
   */
  speak: async (text: string, language: Lang, matterId?: string): Promise<{ audioBase64: string }> => {
    const r = await call("matterSpeak", { text: text.trim().slice(0, SPEAK_CHARS), language, ...(matterId ? { matterId } : {}) });
    const audioBase64 = str(r.audioBase64);
    if (!audioBase64) throw new MatterError("upstream_error", null, "upstream_error");
    return { audioBase64 };
  },
  revise: async (matterId: string, answer: string) => toDraft(await call("matterRevise", { matterId, answer: answer.trim() })),
  confirm: async (matterId: string, draftHash: string): Promise<ConfirmResult> => {
    const r = await call("matterConfirm", { matterId, draftHash });
    return { outcome: oneOf(r.outcome, OUTCOMES, "unknown"), inactiveRecipient: r.unknownCause === "inactive_recipient" };
  },
  cancel: async (matterId: string) => {
    await call("matterCancel", { matterId });
  },
  page: async (matterId: string) => toPage((await call("matterView", { matterId })).page),
  decide: async (request: { matterId: string; target: "approval" | "proposal"; id: string; action: "approve" | "decline" | "accept" | "drop"; draftHash?: string; timeZone?: string }): Promise<DecideResult> => {
    const r = await call("matterDecide", request);
    return { status: str(r.status), outcome: r.outcome === null || r.outcome === undefined ? null : oneOf(r.outcome, OUTCOMES, "unknown"), matterStatus: oneOf(r.matterStatus, STATUSES, "active") };
  },
  /** finish: the owner marks a running matter as done; nothing more is read or sent. */
  setStatus: async (matterId: string, action: "pause" | "resume" | "finish") => {
    await call("matterSetStatus", { matterId, action });
  },
  change: async (matterId: string, text: string) => toDraft(await call("matterChange", { matterId, text: text.trim() })),
  confirmChange: async (matterId: string, draftHash: string) => toDraft(await call("matterChange", { matterId, draftHash })),
  ask: async (text: string, language: Lang, matterId?: string): Promise<AskReply> => {
    const r = await call("matterAsk", { text: text.trim(), language, ...(matterId ? { matterId } : {}) });
    return { intent: oneOf(r.intent, INTENTS, "unclear"), matterId: strOrNull(r.matterId), title: strOrNull(r.title), answer: str(r.answer) };
  },
  message: async (matterId: string, text: string): Promise<MessageResult> => {
    const r = await call("matterMessage", { matterId, text: text.trim() });
    return { id: strOrNull(r.id), question: strOrNull(r.question) };
  },
  readNewTime: async (matterId: string, text: string): Promise<MoveResult> => toMove(await call("matterMove", { matterId, text: text.trim() })),
  moveMeeting: async (matterId: string, start: string): Promise<MoveResult> => toMove(await call("matterMove", { matterId, start })),
  remove: async (matterId: string) => {
    await call("matterDelete", { matterId });
  },
};

/* ---------- Streamed answers (A5, matterStream) ---------- */

export type Briefing = { text: string; matterId: string | null; title: string | null };

/** The stream could not start (as the app's isStreamUnavailable): the same question may be asked whole. */
export const isStreamUnavailable = (error: unknown) => error instanceof MatterError && error.code === "stream_unavailable";

/**
 * One matterStream call: `onPiece` gets the text as it is written, the answer
 * comes back with the done line. An error line becomes the server's reason;
 * a stream with no done line ended early (upstream_error, as in the app).
 */
async function stream(body: Raw, onPiece: (piece: string) => void, signal?: AbortSignal): Promise<Raw> {
  if (!assistantShown()) throw new MatterError("not_configured", null, "not_configured");
  // filled by the lines as they arrive
  const got: { done: Raw | null; failed: MatterError | null } = { done: null, failed: null };
  try {
    await (
      await remote()
    ).postLines(
      "matterStream",
      body,
      (raw) => {
        const line = obj(raw);
        if (got.done || got.failed) return;
        if (line.t === "text" && typeof line.v === "string") onPiece(line.v);
        else if (line.t === "done") got.done = line;
        else if (line.t === "error") got.failed = new MatterError(str(line.reason, "upstream_error"), strOrNull(line.limit), str(line.reason, "upstream_error"));
      },
      signal,
    );
  } catch (error) {
    if (obj(error).code === "stream_unavailable") throw new MatterError(null, null, "stream_unavailable");
    throw toMatterError(error);
  }
  if (got.failed) throw got.failed;
  if (!got.done) throw new MatterError("upstream_error", null, "upstream_error");
  return got.done;
}

const toAsk = (r: Raw): AskReply => ({ intent: oneOf(r.intent, INTENTS, "unclear"), matterId: strOrNull(r.matterId), title: strOrNull(r.title), answer: str(r.answer) });

export const matterStreams = {
  /** "Brief me" on a matter page: the briefing (at most 700 characters) as it is written. */
  briefing: async (language: Lang, matterId: string, timeZone: string, onPiece: (piece: string) => void, signal?: AbortSignal): Promise<Briefing> => {
    const done = await stream({ kind: "briefing", language, matterId, timeZone }, onPiece, signal);
    const b = obj(done.briefing);
    return { text: str(b.text), matterId: strOrNull(b.matterId), title: strOrNull(b.title) };
  },
  /** A question, its answer written as it comes (a briefing asked for follows in the same call). */
  ask: async (text: string, language: Lang, timeZone: string, matterId: string | undefined, onPiece: (piece: string) => void, signal?: AbortSignal): Promise<AskReply> => {
    const done = await stream({ kind: "ask", text: text.trim(), language, timeZone, ...(matterId ? { matterId } : {}) }, onPiece, signal);
    return toAsk(obj(done.ask));
  },
};

function toMove(r: Raw): MoveResult {
  return { slot: slotOf(r.slot), free: r.free === true, moved: r.moved === true, question: strOrNull(r.question) };
}

/* ---------- Live data ---------- */

export type Loaded<T> = { state: "loading" } | { state: "ready"; value: T } | { state: "error" };

/** The owner's matters, live (drafts not confirmed are left out, as in the app). */
export function useMatterList(uid: string | undefined): Loaded<MatterItem[]> {
  const [list, setList] = useState<Loaded<MatterItem[]>>({ state: "loading" });
  useEffect(() => {
    if (!uid || !assistantShown()) return;
    let stop: (() => void) | null = null;
    let gone = false;
    void remote().then((r) => {
      if (gone) return;
      stop = r.listenMatters(
        uid,
        (docs) =>
          setList({
            state: "ready",
            value: docs
              .map((d) => toMatterItem(d.id, d.data))
              .filter((m) => m.status !== "draft")
              .sort((x, y) => y.updatedAt.localeCompare(x.updatedAt)),
          }),
        () => setList({ state: "error" }),
      );
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [uid]);
  return list;
}

export type PageState = { state: "loading" } | { state: "ready"; page: MatterPage } | { state: "missing" } | { state: "error" };

/**
 * One matter's page (matterView), read again whenever the matter changes in
 * Firestore (a reply arrived, a card was decided in the app, it was paused).
 */
export function useMatterPage(uid: string | undefined, matterId: string): { page: PageState; reload: () => Promise<void> } {
  const [page, setPage] = useState<PageState>({ state: "loading" });
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const found = await matters.page(matterId);
      if (mine === seq.current) setPage(found ? { state: "ready", page: found } : { state: "missing" });
    } catch {
      // a failed read keeps what is shown; only a first read that fails says so
      if (mine === seq.current) setPage((current) => (current.state === "ready" ? current : { state: "error" }));
    }
  }, [matterId]);

  useEffect(() => {
    if (!uid || !assistantShown()) return;
    let stop: (() => void) | null = null;
    let gone = false;
    let last: string | null = null;
    let heard = false;
    // without a connection the live record never answers: the page then tries to read once
    // itself, and says it could not (with "Try again") instead of loading for ever
    const giveUp = setTimeout(() => {
      if (!gone && !heard) void reload();
    }, FIRST_READ_MS);
    void remote().then((r) => {
      if (gone) return;
      stop = r.listenMatter(
        uid,
        matterId,
        (data) => {
          heard = true;
          if (!data) {
            seq.current++;
            setPage({ state: "missing" });
            return;
          }
          // the first snapshot loads the page; later ones only when something changed
          const key = `${str(data.updatedAt)}|${num(data.pendingApprovals)}|${str(data.status)}`;
          if (key === last) return;
          last = key;
          void reload();
        },
        () => {
          heard = true;
          void reload();
        },
      );
    });
    return () => {
      gone = true;
      clearTimeout(giveUp);
      stop?.();
    };
  }, [uid, matterId, reload]);

  return { page, reload };
}

/** A matter's emails, oldest first, live. */
export function useMatterEmails(uid: string | undefined, matterId: string): Loaded<MatterEmail[]> {
  const [emails, setEmails] = useState<Loaded<MatterEmail[]>>({ state: "loading" });
  useEffect(() => {
    if (!uid || !assistantShown()) return;
    let stop: (() => void) | null = null;
    let gone = false;
    void remote().then((r) => {
      if (gone) return;
      stop = r.listenMessages(
        uid,
        matterId,
        THREAD_MAX,
        (docs) => setEmails({ state: "ready", value: docs.map((d) => toEmail(d.id, d.data)).reverse() }),
        () => setEmails({ state: "error" }),
      );
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [uid, matterId]);
  return emails;
}

/* ---------- Display helpers ---------- */

/** "Fri, Nov 13, 9:00 AM" in the agenda's zone. */
export function formatWhen(iso: string, lang: Lang, timeZone: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone })
      .format(date)
      .replace(/[  ]/g, " ");
  } catch {
    return date.toISOString();
  }
}

/**
 * A card's day ("2026-12-07", already a date in the matter's zone) as
 * "Mon, Dec 7": read at noon UTC and shown in UTC, so it never shifts.
 */
export function formatDay(day: string, lang: Lang) {
  const date = new Date(`${day}T12:00:00Z`);
  if (!Number.isFinite(date.getTime())) return day;
  return new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

/** time_proposal reasons whose approval books the time (the server's BOOKABLE_ON_APPROVE). */
export const BOOKABLE = new Set<string | null>(["ask_before_booking", "unverified_sender", "outside_windows", "after_end", "owner_confirmed", null]);
/** time_proposal reasons whose approval moves the booked meeting to the card's time. */
export const MOVABLE = new Set<string | null>(["booked_change"]);
/** reply_draft cards the owner asked for (write to them, the meeting moved). */
export const OWNER_EMAIL_REASONS = new Set<string | null>(["owner_message", "meeting_moved"]);
/** Information cards about a contact's email that got no reply. */
export const NO_REPLY_KINDS = new Set<string>(["new_person", "outside_mandate", "unclear", "time_proposal", "many_replies"]);
/** Events whose detail is meant for people (names, a time); the others carry internal categories. */
const READABLE_DETAIL = new Set(["email_sent", "email_received", "email_bounced", "meeting_booked", "meeting_moved", "reply_sent", "follow_up_sent", "email_unconfirmed"]);

export const timelineDetail = (e: TimelineEvent) => (READABLE_DETAIL.has(e.type) && e.detail.trim() ? e.detail.trim() : null);

/** What a read reply meant (the server's read outcome), so the line says the result, not only "Reply read". */
const REPLY_RESULTS = new Set(["picks_time", "asks_for_times", "nothing_to_do", "answer_within_mandate", "goal_reached", "asks_to_stop"]);
/** Read outcomes that end on a card for the owner. */
const REPLY_NEEDS_YOU = new Set(["outside_mandate", "unclear", "unparsed"]);
/** Why a reply was kept without acting on it. */
const NOT_ACTED_REASONS = new Set(["owner", "auto_reply", "not_active"]);

/** The timeline line of an event (the app's matterFormat timelineKey). */
export function timelineLabel(e: TimelineEvent, texts: { type: Record<string, string>; reply: Record<string, string>; notActed: Record<string, string> }): string {
  if (e.type === "email_failed" && e.detail === "mailbox") return texts.type.email_failed_mailbox;
  if (e.type === "reply_read") {
    if (REPLY_RESULTS.has(e.detail)) return texts.reply[e.detail];
    if (REPLY_NEEDS_YOU.has(e.detail)) return texts.reply.needs_you;
  }
  if (e.type === "reply_not_acted_on" && NOT_ACTED_REASONS.has(e.detail)) return texts.notActed[e.detail];
  return texts.type[e.type] ?? texts.type.other;
}

/** The first name of a contact ("Vicente Maldonado" is "Vicente"); an address stays whole. */
export function firstName(name: string | undefined | null): string | null {
  const value = (name ?? "").trim();
  if (!value) return null;
  if (value.includes("@")) return value;
  return value.split(/\s+/)[0] ?? value;
}

/**
 * Client feedback of December 7 (the app's matterStatus.ts ownerEmailNote): an
 * email the owner wrote from their own address says who else got it. The
 * contacts it went to (its To and Cc), else the ones it did not reach, as
 * first names joined for the sentence ("Vicente and Lucia"); names is "" when
 * the matter has no named contact.
 */
export function ownerEmailNote(message: { to: readonly string[]; cc: readonly string[] }, contacts: readonly { name: string; email: string }[], lang: Lang): { sentToContact: boolean; names: string } {
  const sentTo = new Set([...message.to, ...message.cc].map((address) => address.trim().toLowerCase()));
  const reached = contacts.filter((contact) => contact.email && sentTo.has(contact.email.trim().toLowerCase()));
  const named = (reached.length ? reached : contacts).map((contact) => firstName(contact.name) ?? firstName(contact.email)).filter((name): name is string => !!name);
  const unique = [...new Set(named)];
  const and = lang === "es" ? " y " : " and ";
  const names = unique.length <= 1 ? (unique[0] ?? "") : `${unique.slice(0, -1).join(", ")}${and}${unique[unique.length - 1]}`;
  return { sentToContact: reached.length > 0, names };
}

export const isRunning = (status: MatterStatus) => status === "active" || status === "paused";
export const isActionIntent = (intent: AskIntent) => ["pause", "resume", "cancel", "change", "new_matter", "move_meeting", "message"].includes(intent);

/**
 * Client feedback of December 7: what an email program adds under the text,
 * which is not part of the message: an antivirus stamp (Avast or AVG, with its
 * links) or a "Sent from my iPhone" line. The same rules as the app's chat
 * (matterStatus.ts chatText).
 */
const FOOTER_START = [/avast\.com|avg\.com|\[image: (Avast|AVG)\b/i, /^(Virus-free|Libre de virus|Sin virus)\b/i, /checked for viruses|(comprobado|analizado|revisado) en busca de virus/i];
const SENT_FROM = /^(Sent from|Enviado desde|Get Outlook for|Obtener Outlook para|Descargar Outlook para)\b/i;
const SENT_FROM_WHAT = /iPhone|iPad|Android|Galaxy|Samsung|Huawei|Xiaomi|BlackBerry|m[oó]vil|celular|smartphone|mobile|tel[eé]fono|Outlook|Mail|Correo|Yahoo|Gmail/i;
/** A mail program's hidden anchor that shows as text, like Avast's <#DAB4FAD8-2DD7-40BB-...>. */
const ANCHOR = /<#[0-9A-F-]{6,}>/gi;

function isFooterStart(line: string): boolean {
  if (FOOTER_START.some((pattern) => pattern.test(line))) return true;
  return line.length <= 60 && SENT_FROM.test(line) && SENT_FROM_WHAT.test(line);
}

/** The text without an email program's footer (kept whole when nothing is left above it). */
export function withoutMailFooter(text: string): string {
  const lines = text.replace(ANCHOR, "").split(/\r?\n/);
  const end = lines.findIndex((line, i) => i > 0 && lines.slice(0, i).some((l) => l.trim()) && isFooterStart(line.trim()));
  return (end < 0 ? lines : lines.slice(0, end)).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Splits an email into what was written and the older quoted text below it
 * ("On Mon ... wrote:", "-----Original Message-----", "> ..." lines), which
 * the thread shows folded. An email program's footer is left out of what was
 * written (withoutMailFooter).
 */
export function splitQuoted(text: string): { body: string; quoted: string } {
  const lines = text.split(/\r?\n/);
  const isHeader = (l: string) => /^-{2,}\s*(original message|mensaje original|forwarded message|mensaje reenviado)\s*-{2,}$/i.test(l) || /^(on|el)\s.{4,200}\s(wrote|escribi[oó]):$/i.test(l);
  const start = lines.findIndex((line, i) => {
    const l = line.trim();
    if (isHeader(l)) return true;
    // "On Fri, Dec 4, 2026 at 1:18 PM Francisco <" with "francisco@example.com> wrote:" on the next line
    if (/^(on|el)\s/i.test(l) && isHeader(`${l} ${(lines[i + 1] ?? "").trim()}`)) return true;
    // an Outlook header block: "From: ..." followed by "Sent:" or "Date:" (or the Spanish ones)
    if (/^(from|de):\s/i.test(l) && /^(sent|date|enviado|fecha):\s/i.test((lines[i + 1] ?? "").trim())) return i > 0;
    return l.startsWith(">") && lines.slice(i).every((x) => !x.trim() || x.trim().startsWith(">"));
  });
  if (start <= 0) return { body: withoutMailFooter(text), quoted: "" };
  return { body: withoutMailFooter(lines.slice(0, start).join("\n")), quoted: lines.slice(start).join("\n").trim() };
}
