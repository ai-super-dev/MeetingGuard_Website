"use client";

/*
 * The parts of meeting details the website gained from the app in W1:
 * - Notes linked to the meeting, with "Add a note" (src/components/agenda/NoteDialogs.tsx).
 * - Running late (the app's RunningLateSheet): pick the delay, edit the ready message, send it
 *   from your own email program or copy it, then the separate question whether to move the
 *   meeting (only this date of a series). Nothing is sent by Meeting Guard AI.
 * - End meeting now (the app's endNowWrite): the running meeting ends now, kept local.
 * - Guest replies (the app's MeetingGuestReplies): the answers given through the reply link,
 *   approve a proposed time or keep yours, add the link to the invitation, copy it, turn it off.
 */

import { useEffect, useState } from "react";
import { CircleStop, ClockAlert, Copy, Link2, Link2Off, Mail, NotebookPen, Plus, Share2 } from "lucide-react";
import { NoteEditor, type NoteTarget } from "./NoteDialogs";
import { Button, Dialog, useToast } from "./ui";
import { useF } from "@/lib/agenda/featuresI18n";
import { useNow } from "@/lib/agenda/hooks";
import { useA } from "@/lib/agenda/i18n";
import {
  decideGuestAnswer,
  displayZone,
  endMeetingNow,
  guestLinkUrl,
  hasGuestLink,
  listenGuestAnswers,
  revokeGuestLink,
  updateMeeting,
  updateOccurrence,
  useAgenda,
  withGuestLink,
  withoutGuestLink,
  type GuestAnswer,
} from "@/lib/agenda/store";
import { dayKey, fmtDay, fmtTime, MINUTE } from "@/lib/agenda/time";
import type { Meeting, Occurrence } from "@/lib/agenda/types";
import { useLang } from "@/lib/language";

const sectionTitle = "mb-2 text-[0.8rem] text-white/55";
const pill = "flex h-9 w-fit items-center gap-2 rounded-full border border-white/15 px-4 text-[0.85rem] font-medium hover:border-white/30 disabled:opacity-50";

/* ---------- Notes ---------- */

export function MeetingNotes({ meetingId }: { meetingId: string }) {
  const f = useF().notes;
  const s = useAgenda();
  const lang = useLang();
  const [open, setOpen] = useState<NoteTarget | null>(null);
  const notes = s.notes.filter((n) => n.meetingId === meetingId).sort((x, y) => Number(y.pinned) - Number(x.pinned) || y.updatedAt.localeCompare(x.updatedAt));
  return (
    <section className="mt-4" data-meeting-notes>
      <h3 className={sectionTitle}>{f.onMeeting}</h3>
      {notes.length > 0 && (
        <ul className="mb-2 space-y-1.5">
          {notes.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => setOpen({ id: n.id })} className="flex w-full items-start gap-3 rounded-lg border border-white/[0.08] px-3 py-2.5 text-left hover:border-white/15" data-meeting-note>
                <NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-white/45" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9rem] font-medium">{n.title}</span>
                  {n.content && <span className="mt-0.5 line-clamp-2 block text-[0.8rem] text-white/55">{n.content}</span>}
                </span>
                <span className="shrink-0 text-[0.74rem] text-white/45">{fmtDay(n.updatedAt.slice(0, 10), lang, { day: "numeric", month: "short" })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setOpen({ meetingId })} className={pill} data-meeting-add-note>
        <Plus className="h-4 w-4" aria-hidden />
        {f.addOnMeeting}
      </button>
      {open && <NoteEditor target={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

/* ---------- Running late and End meeting now ---------- */

const DELAYS = [5, 10, 15, 30] as const;

/** A timed, not cancelled meeting that hasn't ended (upcoming or running), as the app's canRunLate. */
export const canRunLate = (o: Occurrence, now: number) => !o.meeting.allDay && o.meeting.status !== "cancelled" && o.end.getTime() > now;
/** Started and not ended: the "End meeting now" case. */
export const isRunningNow = (o: Occurrence, now: number) => canRunLate(o, now) && o.start.getTime() <= now;

/** The new start: `minutes` after the start, or after now (next whole minute) once it has started. */
export function lateStart(start: number, minutes: number, now: number) {
  const nowCeil = Math.ceil(now / MINUTE) * MINUTE;
  return Math.max(start, nowCeil) + minutes * MINUTE;
}

/** The ended length: the minutes so far, rounded up, at least one, never longer than planned. Null: nothing to shorten. */
export function endedLength(o: Occurrence, now: number) {
  const planned = Math.round((o.end.getTime() - o.start.getTime()) / MINUTE);
  const elapsed = Math.ceil((now - o.start.getTime()) / MINUTE);
  const length = Math.max(1, Math.min(planned, elapsed));
  return length === planned ? null : length;
}

/** The mail program link: the participants as recipients, the message as the body. */
export function mailtoUrl(to: string[], subject: string, body: string) {
  const list = to.map((e) => encodeURIComponent(e).replace(/%40/g, "@")).join(",");
  return `mailto:${list}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;
}

export function LiveActions({ o }: { o: Occurrence }) {
  const f = useF();
  const now = useNow();
  const [late, setLate] = useState(false);
  const [ending, setEnding] = useState(false);
  if (!canRunLate(o, now)) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-2" data-live-actions>
      <button type="button" onClick={() => setLate(true)} className={pill} data-running-late>
        <ClockAlert className="h-4 w-4" aria-hidden />
        {f.late.button}
      </button>
      {isRunningNow(o, now) && endedLength(o, now) !== null && (
        <button type="button" onClick={() => setEnding(true)} className={pill} data-end-now>
          <CircleStop className="h-4 w-4" aria-hidden />
          {f.endNow.button}
        </button>
      )}
      {late && <RunningLate o={o} onClose={() => setLate(false)} />}
      {ending && <EndNow o={o} onClose={() => setEnding(false)} />}
    </div>
  );
}

function RunningLate({ o, onClose }: { o: Occurrence; onClose: () => void }) {
  const f = useF();
  const t = f.late;
  const a = useA();
  const lang = useLang();
  const s = useAgenda();
  const toast = useToast();
  const zone = displayZone(s);
  const [openedAt] = useState(() => Date.now());
  const [minutes, setMinutes] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [step, setStep] = useState<"compose" | "move">("compose");
  const [outcome, setOutcome] = useState<"mail" | "copied" | null>(null);
  const [busy, setBusy] = useState(false);
  const m = o.meeting;
  const series = !!m.recurrence && !!o.key;

  const newStart = minutes === null ? null : lateStart(o.start.getTime(), minutes, openedAt);
  const timeText = (ms: number) => {
    const d = new Date(ms);
    return dayKey(d, zone) === dayKey(new Date(openedAt), zone) ? fmtTime(d, lang, zone) : `${fmtDay(dayKey(d, zone), lang, { weekday: "short", month: "short", day: "numeric" })}, ${fmtTime(d, lang, zone)}`;
  };

  const pick = (n: number) => {
    setMinutes(n);
    setMessage(t.message(n, o.title, timeText(lateStart(o.start.getTime(), n, openedAt))));
  };

  const recipients = m.participants.map((p) => p.email).filter(Boolean);
  const names = m.participants.map((p) => p.name?.trim() || p.email);

  const email = () => {
    window.location.href = mailtoUrl(recipients, t.shareTitle(o.title), message);
    setOutcome("mail");
    setStep("move");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setOutcome("copied");
      toast(t.copied);
      setStep("move");
    } catch {
      toast(a.errors.save, { tone: "error" });
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: t.shareTitle(o.title), text: message });
      setOutcome("mail");
      setStep("move");
    } catch {
      // closed without sharing: stays on the message
    }
  };

  const move = async () => {
    if (newStart === null) return;
    setBusy(true);
    const startAt = new Date(newStart).toISOString();
    try {
      if (series) await updateOccurrence(m.id, o.key, { startAt });
      else await updateMeeting(m.id, { startAt });
      toast(t.moved(timeText(newStart)));
      onClose();
    } catch {
      setBusy(false);
      toast(a.errors.save, { tone: "error" });
    }
  };

  const moveNote = [series ? t.moveNoteSeries : t.moveNote, m.source === "device" ? t.moveNoteDevice : m.source === "outlook" ? t.moveNoteOutlook : t.moveNoteGoogle].join(" ");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <Dialog
      title={t.title}
      onClose={onClose}
      size="lg"
      footer={
        step === "compose" ? (
          <>
            <Button variant="ghost" className="mr-auto" onClick={() => setStep("move")} disabled={minutes === null} data-late-just-move>
              {t.justMove}
            </Button>
            <Button onClick={() => void copy()} disabled={minutes === null || !message.trim()} data-late-copy>
              <Copy className="h-4 w-4" aria-hidden />
              {t.copy}
            </Button>
            {recipients.length > 0 ? (
              <Button variant="primary" onClick={email} disabled={minutes === null || !message.trim()} data-late-email>
                <Mail className="h-4 w-4" aria-hidden />
                {t.email}
              </Button>
            ) : (
              canShare && (
                <Button variant="primary" onClick={() => void share()} disabled={minutes === null || !message.trim()} data-late-share>
                  <Share2 className="h-4 w-4" aria-hidden />
                  {t.share}
                </Button>
              )
            )}
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose} data-late-keep>
              {t.keep}
            </Button>
            <Button variant="primary" busy={busy} onClick={() => void move()} data-late-move>
              {t.move(newStart === null ? "" : timeText(newStart))}
            </Button>
          </>
        )
      }
    >
      {step === "compose" ? (
        <div data-late-compose>
          <p className="text-[0.86rem] text-white/65">{t.howLate}</p>
          <div role="radiogroup" aria-label={t.howLate} className="mt-2 flex flex-wrap gap-2">
            {DELAYS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={minutes === n}
                onClick={() => pick(n)}
                data-late-delay={n}
                className={`h-9 rounded-full border px-4 text-[0.86rem] font-medium transition-colors ${minutes === n ? "border-white/60 bg-white/[0.1]" : "border-white/15 hover:border-white/30"}`}
              >
                {t.delay(n)}
              </button>
            ))}
          </div>
          {newStart !== null && (
            <>
              <p className="mt-4 text-[0.9rem] font-medium" data-late-new-time>
                {t.newTime(timeText(newStart))}
              </p>
              <label htmlFor="late-message" className="mt-4 mb-1.5 block text-[0.8rem] font-medium text-white/65">
                {t.messageLabel}
              </label>
              <textarea
                id="late-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={1000}
                className="w-full rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-[0.9rem] text-white outline-none focus:border-white/35"
                data-late-message
              />
              {names.length > 0 && <p className="mt-1.5 text-[0.76rem] text-white/45">{t.participants(names.join(", "))}</p>}
            </>
          )}
        </div>
      ) : (
        <div data-late-move-step>
          {outcome && <p className="mb-4 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[0.84rem] text-white/70">{outcome === "mail" ? t.handedOver : t.copiedNote}</p>}
          <p className="text-[0.95rem] font-medium">{t.moveQuestion(newStart === null ? "" : timeText(newStart))}</p>
          <p className="mt-2 text-[0.84rem] text-white/60">{moveNote}</p>
        </div>
      )}
    </Dialog>
  );
}

function EndNow({ o, onClose }: { o: Occurrence; onClose: () => void }) {
  const f = useF().endNow;
  const a = useA();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const series = !!o.meeting.recurrence && !!o.key;
  const end = async () => {
    const length = endedLength(o, Date.now());
    if (length === null) return onClose();
    setBusy(true);
    try {
      await endMeetingNow(o.meeting.id, series ? o.key : null, length);
      toast(f.ended);
      onClose();
    } catch {
      setBusy(false);
      toast(a.errors.save, { tone: "error" });
    }
  };
  return (
    <Dialog
      title={f.title(o.title)}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {a.common.cancel}
          </Button>
          <Button variant="danger" busy={busy} onClick={() => void end()} data-end-now-confirm>
            {f.confirm}
          </Button>
        </>
      }
    >
      <p className="text-[0.9rem] text-white/75">{series ? f.messageSeries : f.message}</p>
    </Dialog>
  );
}

/* ---------- Guest replies ---------- */

function guestLabel(g: GuestAnswer, fallback: string) {
  if (g.guestName && g.guestEmail) return `${g.guestName} <${g.guestEmail}>`;
  return g.guestName ?? g.guestEmail ?? fallback;
}

export function GuestReplies({ m }: { m: Meeting }) {
  const f = useF().guests;
  const a = useA();
  const lang = useLang();
  const s = useAgenda();
  const toast = useToast();
  const zone = displayZone(s);
  const [answers, setAnswers] = useState<GuestAnswer[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [approving, setApproving] = useState<GuestAnswer | null>(null);
  const [turningOff, setTurningOff] = useState(false);

  useEffect(() => listenGuestAnswers(m.id, setAnswers), [m.id]);

  const linked = hasGuestLink(m.description ?? "");
  // a series takes accept and decline too (the page shows its next date), so it has the link as well
  const canHaveLink = m.participants.length > 0 && m.status !== "cancelled";
  if (!canHaveLink && answers.length === 0) return null;

  const when = (iso: string) => {
    const d = new Date(iso);
    return `${fmtDay(dayKey(d, zone), lang, { weekday: "short", month: "short", day: "numeric" })}, ${fmtTime(d, lang, zone)}`;
  };
  const fail = () => toast(f.failed, { tone: "error" });

  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    try {
      await work();
    } catch {
      fail();
    } finally {
      setBusy(null);
    }
  };

  const addToInvite = () =>
    run("add", async () => {
      const url = await guestLinkUrl(m.id, lang);
      await updateMeeting(m.id, { description: withGuestLink(m.description ?? "", f.linkLine, url) });
      toast(f.addToInviteDone);
    });

  const copyLink = () =>
    run("copy", async () => {
      const url = await guestLinkUrl(m.id, lang);
      await navigator.clipboard.writeText(f.shareMessage(m.title, url));
      toast(f.linkCopied);
    });

  const turnOff = () =>
    run("off", async () => {
      setTurningOff(false);
      await revokeGuestLink(m.id);
      if (linked) await updateMeeting(m.id, { description: withoutGuestLink(m.description ?? "") });
      toast(f.turnOffDone);
    });

  const decide = (g: GuestAnswer, approve: boolean) =>
    run(g.id, async () => {
      setApproving(null);
      if (approve && g.proposedStartAt) {
        await updateMeeting(m.id, { startAt: g.proposedStartAt });
        await decideGuestAnswer(g.id, "approved");
        for (const other of answers) {
          if (other.id !== g.id && other.kind === "proposed" && (other.state === "new" || other.state === "seen")) await decideGuestAnswer(other.id, "superseded").catch(() => undefined);
        }
      } else {
        await decideGuestAnswer(g.id, "declined");
      }
    });

  const status = (g: GuestAnswer) => (g.kind === "accepted" ? f.accepted : g.kind === "declined" ? f.declined : f.proposed(g.proposedStartAt ? when(g.proposedStartAt) : ""));

  return (
    <section className="mt-4" data-guest-replies>
      <h3 className={sectionTitle}>{f.section}</h3>
      {answers.length === 0 ? (
        <p className="mb-2 text-[0.84rem] text-white/55">{f.empty}</p>
      ) : (
        <ul className="mb-2 space-y-1.5">
          {answers.map((g) => {
            const open = g.kind === "proposed" && (g.state === "new" || g.state === "seen");
            const stale = open && Date.parse(g.meetingStartAtSeen) !== Date.parse(m.startAt);
            return (
              <li key={g.id} className="rounded-lg border border-white/[0.08] px-3 py-2.5" data-guest-reply={g.id}>
                <p className="text-[0.9rem] font-medium break-words">{guestLabel(g, f.someone)}</p>
                <p className="text-[0.84rem] text-white/60">
                  {status(g)}
                  {g.state === "approved" ? ` - ${f.approved}` : g.kind === "proposed" && g.state === "declined" ? ` - ${f.kept}` : ""}
                </p>
                {g.message && <p className="mt-1 text-[0.84rem] break-words whitespace-pre-line text-white/75">{f.note(g.message)}</p>}
                {stale && <p className="mt-1 text-[0.78rem] text-accent-soft">{f.stale}</p>}
                {open && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button variant="primary" className="h-9! px-3! text-[0.82rem]!" disabled={busy !== null} onClick={() => setApproving(g)} data-guest-approve>
                      {f.approve}
                    </Button>
                    <Button variant="ghost" className="h-9! px-3! text-[0.82rem]!" disabled={busy !== null} busy={busy === g.id} onClick={() => void decide(g, false)} data-guest-keep>
                      {f.keep}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {canHaveLink && (
        <div className="flex flex-wrap gap-2">
          {!linked && (
            <button type="button" onClick={() => void addToInvite()} disabled={busy !== null} className={pill} data-guest-link-add>
              <Link2 className="h-4 w-4" aria-hidden />
              {f.addToInvite}
            </button>
          )}
          <button type="button" onClick={() => void copyLink()} disabled={busy !== null} className={pill} data-guest-link-copy>
            <Copy className="h-4 w-4" aria-hidden />
            {f.copyLink}
          </button>
          <button type="button" onClick={() => setTurningOff(true)} disabled={busy !== null} className={`${pill} text-accent-soft`} data-guest-link-off>
            <Link2Off className="h-4 w-4" aria-hidden />
            {f.turnOff}
          </button>
        </div>
      )}

      {approving?.proposedStartAt && (
        <Dialog
          title={f.approveTitle}
          size="sm"
          onClose={() => setApproving(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setApproving(null)}>
                {a.common.cancel}
              </Button>
              <Button variant="primary" onClick={() => void decide(approving, true)} data-guest-approve-confirm>
                {f.approveAction}
              </Button>
            </>
          }
        >
          <p className="text-[0.9rem] text-white/75">{f.approveBody(when(approving.proposedStartAt))}</p>
        </Dialog>
      )}
      {turningOff && (
        <Dialog
          title={f.turnOffTitle}
          size="sm"
          onClose={() => setTurningOff(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setTurningOff(false)}>
                {a.common.cancel}
              </Button>
              <Button variant="danger" onClick={() => void turnOff()} data-guest-link-off-confirm>
                {f.turnOff}
              </Button>
            </>
          }
        >
          <p className="text-[0.9rem] text-white/75">{f.turnOffBody}</p>
        </Dialog>
      )}
    </section>
  );
}
