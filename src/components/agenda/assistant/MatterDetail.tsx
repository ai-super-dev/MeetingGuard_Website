"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft, CalendarCheck, Copy, MailPlus, PauseCircle, PlayCircle, Trash2, XCircle } from "lucide-react";
import { useAs } from "@/lib/agenda/assistantI18n";
import {
  BOOKABLE,
  formatCost,
  formatWhen,
  isRunning,
  matters,
  NO_REPLY_KINDS,
  OWNER_EMAIL_REASONS,
  ANSWER_CHARS,
  timelineDetail,
  useMatterEmails,
  useMatterPage,
  type Card,
  type DecideResult,
  type Lang,
  type MatterItem,
  type MatterPage,
  type Proposal,
} from "@/lib/agenda/matters";
import { Button, Spinner, useToast } from "../ui";
import { AskPanel } from "./AskPanel";
import { ConfirmDialog, EmailView, LineBox, Note, Panel, TextBox, useRunner } from "./shared";
import { Thread } from "./Thread";

const EXPECTED: Record<string, string> = { approve: "approved", decline: "declined", accept: "accepted", drop: "dropped" };

/**
 * One matter on the web (A6): what waits for the owner (the same cards as in
 * the app), the proposed tasks, the full email thread, the timeline and the
 * cost, and everything the owner can do with it. The page reads itself again
 * whenever the matter changes, so a card decided in the app disappears here
 * by itself; a card decided twice is done once (the server answers the first
 * decision, and the page says so).
 */
export function MatterDetail({ uid, matterId, item, lang, zone, onBack }: { uid: string; matterId: string; item: MatterItem | null; lang: Lang; zone: string; onBack: () => void }) {
  const t = useAs();
  const { page, reload } = useMatterPage(uid, matterId);
  const emails = useMatterEmails(uid, matterId);

  const back = (
    <Button variant="ghost" onClick={onBack} className="-ml-2 lg:hidden">
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {t.page.back}
    </Button>
  );

  if (page.state === "loading") return <Spinner label={t.title} />;
  if (page.state === "missing" || page.state === "error") {
    return (
      <div className="space-y-3">
        {back}
        <Note tone="warning">{page.state === "missing" ? t.page.notFound : t.page.loadFailed}</Note>
        {page.state === "error" && <Button onClick={() => void reload()}>{t.retry}</Button>}
      </div>
    );
  }
  return <Loaded key={matterId} page={page.page} item={item} emails={emails} reload={reload} back={back} lang={lang} zone={zone} onGone={onBack} />;
}

type Busy = string;

function Loaded({
  page,
  item,
  emails,
  reload,
  back,
  lang,
  zone,
  onGone,
}: {
  page: MatterPage;
  item: MatterItem | null;
  emails: ReturnType<typeof useMatterEmails>;
  reload: () => Promise<void>;
  back: ReactNode;
  lang: Lang;
  zone: string;
  onGone: () => void;
}) {
  const t = useAs();
  const toast = useToast();
  const { busy, run } = useRunner<Busy>();
  const [asking, setAsking] = useState<"cancel" | "delete" | null>(null);
  const m = page.matter;
  const id = m.id;
  const running = isRunning(m.status);
  const contact = m.contacts[0] || t.contact.someone;

  /** A decision; when the app (or another window) decided first, the server answers that and the page says so. */
  const decided = (action: string, result: DecideResult, success: () => void) => {
    if (result.status !== EXPECTED[action]) toast(t.page.already);
    else success();
  };

  const decideCard = (card: Card, action: "approve" | "decline") =>
    run(`${action}-${card.id}`, async () => {
      const result = await matters.decide({ matterId: id, target: "approval", id: card.id, action, ...(action === "approve" && card.draftHash ? { draftHash: card.draftHash } : {}) });
      decided(action, result, () => {
        if (result.outcome === "sent") toast(t.page.sent);
        else if (result.outcome === "sending") toast(t.page.sending);
        else if (result.outcome === "failed") toast(t.page.notSent, { tone: "error" });
        else if (result.outcome === "unknown") toast(t.page.unknown);
      });
      await reload();
    });

  const decideProposal = (p: Proposal, action: "accept" | "drop") =>
    run(`${action}-${p.id}`, async () => {
      const result = await matters.decide({ matterId: id, target: "proposal", id: p.id, action, ...(action === "accept" ? { timeZone: zone } : {}) });
      decided(action, result, () => {
        if (action === "accept") toast(t.page.accepted);
      });
      await reload();
    });

  const setStatus = (action: "pause" | "resume") =>
    run(action, async () => {
      await matters.setStatus(id, action);
      toast(action === "pause" ? t.page.paused : t.page.resumed);
      await reload();
    });

  const cancel = () =>
    run("cancel", async () => {
      await matters.cancel(id);
      setAsking(null);
      toast(t.result.cancelled);
      await reload();
    });

  const remove = () =>
    run("delete", async () => {
      await matters.remove(id);
      setAsking(null);
      toast(t.page.deleted);
      onGone();
    });

  const retryFirst = (hash: string) =>
    run("retry-first", async () => {
      const r = await matters.confirm(id, hash);
      toast(r.outcome === "sent" ? t.page.sent : r.outcome === "failed" ? t.page.notSent : r.outcome === "sending" ? t.page.sending : t.page.unknown, { tone: r.outcome === "failed" ? "error" : "ok" });
      await reload();
    });

  const statusTone = m.status === "active" ? "bg-[#1fa37a]/12 text-[#1fa37a]" : m.status === "paused" ? "bg-warm/12 text-warm" : "bg-white/[0.07] text-white/60";

  return (
    <div className="space-y-4">
      {back}
      <header>
        <h2 className="text-[1.35rem] leading-snug font-semibold tracking-[-0.015em] break-words">{m.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${statusTone}`}>{t.status[m.status]}</span>
          {page.approvals.length > 0 && <span className="rounded-full bg-warm/12 px-2.5 py-0.5 text-[0.75rem] font-semibold text-warm">{t.page.needYou(page.approvals.length)}</span>}
        </div>
      </header>

      {m.meeting && (
        <Note tone="info" className="flex items-center gap-2">
          <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden />
          {t.page.meetingBooked(formatWhen(m.meeting.start, lang, zone))}
        </Note>
      )}
      {page.firstSend?.state === "failed" && (
        <Note tone="warning">
          <p>{t.page.firstFailed}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {page.firstSend.draftHash && (
              <Button variant="primary" onClick={() => void retryFirst(page.firstSend!.draftHash!)} busy={busy === "retry-first"} disabled={busy !== null}>
                {t.result.retry}
              </Button>
            )}
            <Button onClick={() => setAsking("cancel")} disabled={busy !== null}>
              {t.cancel}
            </Button>
          </div>
        </Note>
      )}
      {page.firstSend?.state === "unknown" && <Note tone="warning">{t.page.firstUnknown}</Note>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        {/* what needs the owner, then the emails */}
        <div className="min-w-0 space-y-4">
          <Panel title={t.page.cardsTitle}>
            {page.approvals.length === 0 ? (
              <p className="text-[0.88rem] text-white/55">{t.page.noCards}</p>
            ) : (
              <ul className="space-y-3">
                {page.approvals.map((card) => (
                  <CardItem key={card.id} card={card} busy={busy} lang={lang} zone={zone} onDecide={(action) => void decideCard(card, action)} />
                ))}
              </ul>
            )}
          </Panel>

          {page.proposals.length > 0 && (
            <Panel title={t.page.proposalsTitle}>
              <ul className="space-y-3">
                {page.proposals.map((p) => (
                  <li key={p.id} className="rounded-xl border border-white/[0.08] p-3.5">
                    <p className="text-[0.92rem] font-medium">{p.title}</p>
                    {p.due && <p className="mt-1 text-[0.8rem] text-white/55">{t.page.proposalDue(p.due.time ? `${p.due.date} ${p.due.time}` : p.due.date)}</p>}
                    <p className="mt-1.5 text-[0.82rem] text-white/55">{t.card.quote(p.quote)}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="task" onClick={() => void decideProposal(p, "accept")} busy={busy === `accept-${p.id}`} disabled={busy !== null}>
                        {t.page.accept}
                      </Button>
                      <Button onClick={() => void decideProposal(p, "drop")} busy={busy === `drop-${p.id}`} disabled={busy !== null}>
                        {t.page.drop}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Thread emails={emails} bounced={item?.bounced ?? []} purged={!!item?.purgedAt} lang={lang} zone={zone} />
        </div>

        {/* what the owner can do, and what happened */}
        <div className="min-w-0 space-y-4">
          <Panel title={t.ask.titleMatter}>
            <AskPanel lang={lang} zone={zone} matterId={id} contactName={m.contacts[0]} onChanged={() => void reload()} />
          </Panel>

          {m.status === "active" && <ContactActions matterId={id} contact={contact} hasMeeting={!!m.meeting} lang={lang} zone={zone} onChanged={() => void reload()} />}

          {page.address && running && <AddEmail address={page.address} />}

          {page.events.length > 0 && (
            <Panel title={t.timeline.title}>
              <ol>
                {page.events.map((e, i) => {
                  const detail = timelineDetail(e);
                  const label = e.type === "email_failed" && e.detail === "mailbox" ? t.timeline.type.email_failed_mailbox : (t.timeline.type[e.type] ?? t.timeline.type.other);
                  return (
                    <li key={`${e.at}-${i}`} className="flex gap-3">
                      <span className="flex w-3 flex-col items-center" aria-hidden>
                        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${i === 0 ? "bg-[#4f8df9]" : "bg-white/25"}`} />
                        {i < page.events.length - 1 && <span className="mt-1 w-px flex-1 bg-white/10" />}
                      </span>
                      <div className="min-w-0 flex-1 pb-3">
                        <time dateTime={e.at} className="text-[0.74rem] text-white/45">
                          {formatWhen(e.at, lang, zone)}
                        </time>
                        <p className="text-[0.86rem] break-words">{detail ? `${label}: ${detail}` : label}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
              {page.usage && (
                <p className="mt-1 border-t border-white/[0.06] pt-3 text-[0.78rem] text-white/50">
                  {page.usage.costUsd !== null ? t.page.cost(formatCost(page.usage.costUsd), page.usage.modelCalls, page.usage.emails) : t.page.usage(page.usage.modelCalls, page.usage.emails)}
                </p>
              )}
            </Panel>
          )}

          <Panel title={t.page.manage}>
            <div className="flex flex-col items-start gap-1">
              {running && (
                <Button variant="ghost" onClick={() => void setStatus(m.status === "active" ? "pause" : "resume")} busy={busy === "pause" || busy === "resume"} disabled={busy !== null} className="-ml-2">
                  {m.status === "active" ? <PauseCircle className="h-4 w-4" aria-hidden /> : <PlayCircle className="h-4 w-4" aria-hidden />}
                  {m.status === "active" ? t.page.pause : t.page.resume}
                </Button>
              )}
              {running && (
                <Button variant="ghost" onClick={() => setAsking("cancel")} disabled={busy !== null} className="-ml-2 text-accent-soft! hover:bg-accent/10!">
                  <XCircle className="h-4 w-4" aria-hidden />
                  {t.cancel}
                </Button>
              )}
              <Button variant="ghost" onClick={() => setAsking("delete")} disabled={busy !== null} className="-ml-2 text-accent-soft! hover:bg-accent/10!">
                <Trash2 className="h-4 w-4" aria-hidden />
                {t.page.delete}
              </Button>
            </div>
          </Panel>
        </div>
      </div>

      {asking === "cancel" && (
        <ConfirmDialog
          title={t.page.cancelTitle}
          message={t.page.cancelMessage}
          confirm={t.page.cancelConfirm}
          keep={t.page.cancelKeep}
          busy={busy === "cancel"}
          onConfirm={() => void cancel()}
          onClose={() => setAsking(null)}
        />
      )}
      {asking === "delete" && (
        <ConfirmDialog
          title={t.page.deleteTitle}
          message={t.page.deleteMessage}
          confirm={t.page.deleteConfirm}
          keep={t.page.deleteKeep}
          busy={busy === "delete"}
          onConfirm={() => void remove()}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}

/** One card waiting for the owner, as in the app: an email shown as an email, and its two choices. */
function CardItem({ card, busy, lang, zone, onDecide }: { card: Card; busy: string | null; lang: Lang; zone: string; onDecide: (action: "approve" | "decline") => void }) {
  const t = useAs();
  const book = card.kind === "time_proposal" && !!card.slot && BOOKABLE.has(card.reason);
  const ownerEmail = card.kind === "reply_draft" && OWNER_EMAIL_REASONS.has(card.reason);
  const verb = book ? "book" : ownerEmail ? "owner_email" : card.kind === "reply_draft" || card.kind === "goal_reached" ? card.kind : "default";
  // information only: one button that marks it as read (nothing is sent or booked)
  const info = verb === "default";
  const title = ownerEmail ? t.card.kind.owner_email : card.reason === "owner_confirmed" ? t.card.kind.owner_confirmed : (t.card.kind[card.kind] ?? t.card.kind.other);
  return (
    <li className={`rounded-xl border p-3.5 ${info ? "border-white/[0.08]" : "border-warm/25 bg-warm/[0.03]"}`}>
      <p className="text-[0.95rem] font-semibold">{title}</p>
      {card.reason && t.card.reason[card.reason] && <p className="mt-1 text-[0.84rem] text-white/60">{t.card.reason[card.reason]}</p>}
      {card.from && <p className="mt-1 text-[0.8rem] text-white/55">{card.kind === "bounce" ? t.card.address(card.from) : t.card.from(card.from)}</p>}
      {card.slot && <p className="mt-2 text-[0.92rem] font-medium">{t.card.slot(formatWhen(card.slot.start, lang, zone))}</p>}
      {card.quote && <p className="mt-2 text-[0.86rem] break-words text-white/75">{t.card.quote(card.quote)}</p>}
      {card.guardFlags.length > 0 && (
        <Note tone="warning" className="mt-2">
          {t.card.guard.title} {card.guardFlags.map((f) => t.card.guard[f] ?? f).join(", ")}
        </Note>
      )}
      {card.draft && (
        <div className="mt-2.5">
          <EmailView to={card.draft.to} cc={card.draft.cc} subject={card.draft.subject} text={card.draft.text} />
        </div>
      )}
      {info && NO_REPLY_KINDS.has(card.kind) && <p className="mt-2 text-[0.8rem] text-white/55">{t.card.noReply}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant={info ? "secondary" : "primary"} onClick={() => onDecide("approve")} busy={busy === `approve-${card.id}`} disabled={busy !== null}>
          {info ? t.card.markRead : t.card.approve[verb]}
        </Button>
        {!info && (
          <Button onClick={() => onDecide("decline")} busy={busy === `decline-${card.id}`} disabled={busy !== null}>
            {t.card.decline[verb]}
          </Button>
        )}
      </div>
    </li>
  );
}

/**
 * On a running matter: move the booked meeting (the server reads the new time;
 * only "Move it" moves it) and write to the contact (an email card to check
 * and send). Nothing here sends an email.
 */
function ContactActions({ matterId, contact, hasMeeting, lang, zone, onChanged }: { matterId: string; contact: string; hasMeeting: boolean; lang: Lang; zone: string; onChanged: () => void }) {
  const t = useAs();
  const toast = useToast();
  const { busy, run } = useRunner<"check" | "move" | "write">();
  const [when, setWhen] = useState("");
  const [proposed, setProposed] = useState<{ start: string; free: boolean } | null>(null);
  const [moveNote, setMoveNote] = useState<string | null>(null);
  const [words, setWords] = useState("");
  const [writeNote, setWriteNote] = useState<string | null>(null);

  const check = () =>
    run("check", async () => {
      if (!when.trim()) return;
      const read = await matters.readNewTime(matterId, when);
      setProposed(read.slot ? { start: read.slot.start, free: read.free } : null);
      setMoveNote(read.slot ? null : read.question);
    });

  const move = () =>
    run("move", async () => {
      if (!proposed) return;
      const moved = await matters.moveMeeting(matterId, proposed.start);
      setProposed(null);
      if (!moved.moved) {
        setMoveNote(moved.question);
        return;
      }
      setWhen("");
      toast(t.move.moved);
      onChanged();
    });

  const write = () =>
    run("write", async () => {
      if (!words.trim()) return;
      const written = await matters.message(matterId, words);
      if (!written.id) {
        setWriteNote(written.question);
        return;
      }
      setWords("");
      setWriteNote(null);
      toast(t.contact.written);
      onChanged();
    });

  return (
    <>
      {hasMeeting && (
        <Panel title={t.move.title}>
          <LineBox
            label={t.move.label}
            placeholder={t.move.placeholder}
            value={when}
            onChange={(v) => {
              setWhen(v);
              setProposed(null);
            }}
            max={300}
            onSubmit={() => void check()}
            disabled={busy !== null}
          />
          <Button className="mt-3" onClick={() => void check()} busy={busy === "check"} disabled={busy !== null || !when.trim()}>
            {t.move.check}
          </Button>
          {moveNote && <p className="mt-3 text-[0.88rem]">{moveNote}</p>}
          {proposed && (
            <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5">
              <p className="text-[0.95rem] font-semibold">{t.move.newTime(formatWhen(proposed.start, lang, zone))}</p>
              <p className="mt-1 text-[0.84rem] text-white/60">{proposed.free ? t.move.free : t.move.busy}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => void move()} busy={busy === "move"} disabled={busy !== null}>
                  {t.move.apply}
                </Button>
                <Button onClick={() => setProposed(null)} disabled={busy !== null}>
                  {t.ask.notNow}
                </Button>
              </div>
            </div>
          )}
        </Panel>
      )}
      <Panel title={t.contact.title}>
        <TextBox label={t.contact.label(contact)} placeholder={t.contact.placeholder} value={words} onChange={setWords} max={ANSWER_CHARS} onSubmit={() => void write()} disabled={busy !== null} />
        <Button className="mt-3" onClick={() => void write()} busy={busy === "write"} disabled={busy !== null || !words.trim()}>
          {t.contact.write}
        </Button>
        {writeNote && <p className="mt-3 text-[0.88rem]">{writeNote}</p>}
      </Panel>
    </>
  );
}

/** The matter's own address, shown only when the owner asks to add an email (as in the app). */
function AddEmail({ address }: { address: string }) {
  const t = useAs();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="detail" onClick={() => setOpen(true)} className="w-full">
        <MailPlus className="h-4 w-4" aria-hidden />
        {t.page.addEmailTitle}
      </Button>
    );
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      toast(t.page.addEmailCopied);
    } catch {
      // the address stays selectable on screen
    }
  };
  return (
    <Panel title={t.page.addEmailTitle}>
      <p className="text-[0.84rem] text-white/60">{t.page.addEmailHow}</p>
      <p className="mt-2.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 font-mono text-[0.84rem] break-all select-all">{address}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void copy()}>
          <Copy className="h-4 w-4" aria-hidden />
          {t.page.addEmailCopy}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t.page.addEmailClose}
        </Button>
      </div>
    </Panel>
  );
}
