"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, CircleCheck, Copy, MailPlus, PauseCircle, PlayCircle, Trash2, XCircle } from "lucide-react";
import { useAs } from "@/lib/agenda/assistantI18n";
import {
  BOOKABLE,
  MOVABLE,
  formatDay,
  formatWhen,
  isRunning,
  isStaleDecision,
  MatterError,
  matters,
  NO_REPLY_KINDS,
  OWNER_EMAIL_REASONS,
  ANSWER_CHARS,
  timelineDetail,
  timelineLabel,
  useMatterEmails,
  useMatterPage,
  type Card,
  type DecideResult,
  type Lang,
  type MatterItem,
  type MatterPage,
  type Proposal,
} from "@/lib/agenda/matters";
import { dayKey } from "@/lib/agenda/time";
import { useHref } from "@/lib/language";
import { Button, Spinner, useToast } from "../ui";
import { AskPanel } from "./AskPanel";
import { ConfirmDialog, EmailView, LineBox, Note, Panel, TextBox, useRunner } from "./shared";
import { Thread } from "./Thread";

const EXPECTED: Record<string, string> = { approve: "approved", decline: "declined", accept: "accepted", drop: "dropped" };

/**
 * One matter on the web (A6): what waits for the owner (the same cards as in
 * the app), the proposed tasks, the full email thread and the timeline, and
 * everything the owner can do with it. The page reads itself again whenever
 * the matter changes, so a card decided in the app disappears here by itself;
 * a card decided twice is done once (the server answers the first decision,
 * and the page says so). A decision the server refuses also reads the page
 * again, so a card that is no longer valid does not stay.
 */
export function MatterDetail({
  uid,
  matterId,
  item,
  lang,
  zone,
  onBack,
  onNewMatter,
}: {
  uid: string;
  matterId: string;
  item: MatterItem | null;
  lang: Lang;
  zone: string;
  onBack: () => void;
  /** Words typed in "Ask" that are a new matter: open New matter with them. */
  onNewMatter: (text: string) => void;
}) {
  const t = useAs();
  const { page, reload } = useMatterPage(uid, matterId);
  const emails = useMatterEmails(uid, matterId);

  const back = (
    <Button variant="ghost" onClick={onBack} className="-ml-2 lg:hidden">
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {t.page.back}
    </Button>
  );

  if (page.state === "loading") {
    return (
      <div>
        {back}
        <Spinner label={t.title} />
      </div>
    );
  }
  if (page.state === "missing" || page.state === "error") {
    return (
      <div className="space-y-3">
        {back}
        <Note tone="warning">{page.state === "missing" ? t.page.notFound : t.page.loadFailed}</Note>
        {page.state === "error" && <Button onClick={() => void reload()}>{t.retry}</Button>}
      </div>
    );
  }
  return <Loaded key={matterId} page={page.page} item={item} emails={emails} reload={reload} back={back} lang={lang} zone={zone} onGone={onBack} onNewMatter={onNewMatter} />;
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
  onNewMatter,
}: {
  page: MatterPage;
  item: MatterItem | null;
  emails: ReturnType<typeof useMatterEmails>;
  reload: () => Promise<void>;
  back: ReactNode;
  lang: Lang;
  zone: string;
  onGone: () => void;
  onNewMatter: (text: string) => void;
}) {
  const t = useAs();
  const href = useHref();
  const toast = useToast();
  const { busy, run } = useRunner<Busy>();
  const [asking, setAsking] = useState<"cancel" | "delete" | "finish" | null>(null);
  /** "Other time" on a time card: the card whose time the owner answers with another one. */
  const [otherTimeCard, setOtherTimeFor] = useState<string | null>(null);
  const m = page.matter;
  const id = m.id;
  const running = isRunning(m.status);
  const active = m.status === "active";
  // as in the app: only cards that still wait count, and a matter that ended shows no decisions
  // (they can no longer be carried out); a paused one shows them, to decide once it is resumed
  const cards = running ? page.approvals.filter((card) => card.status === "pending") : [];
  // only while that card still waits (it may have been decided in the app meanwhile)
  const otherTimeFor = active && otherTimeCard && cards.some((card) => card.id === otherTimeCard) ? otherTimeCard : null;
  const contact = m.contacts[0] || t.contact.someone;
  // "See in calendar": the web calendar on the meeting's day, with the meeting open when its record is known
  const meetingDay = m.meeting && Number.isFinite(Date.parse(m.meeting.start)) ? dayKey(new Date(m.meeting.start), zone) : null;
  const calendarLink = meetingDay ? `${href("/app/calendar")}?view=day&date=${meetingDay}${item?.meetingId ? `&open=${encodeURIComponent(item.meetingId)}` : ""}` : null;

  /**
   * A decision the server did not take: decided the other way elsewhere (it
   * answers invalid_request), or the card is no longer valid. The page reads
   * itself again either way; only the first case has its own words.
   */
  const refused = async (error: unknown): Promise<boolean> => {
    if (!isStaleDecision(error)) return false;
    await reload();
    if (error instanceof MatterError && error.reason === "invalid_request") {
      toast(t.page.already);
      return true;
    }
    return false;
  };

  /** A decision; when the app (or another window) decided first, the server answers that and the page says so. */
  const decided = (action: string, result: DecideResult, success: () => void) => {
    if (result.status !== EXPECTED[action]) toast(t.page.already);
    else success();
  };

  const decideCard = (card: Card, action: "approve" | "decline") =>
    run(`${action}-${card.id}`, async () => {
      let result: DecideResult;
      try {
        result = await matters.decide({ matterId: id, target: "approval", id: card.id, action, ...(action === "approve" && card.draftHash ? { draftHash: card.draftHash } : {}) });
      } catch (error) {
        if (await refused(error)) return;
        throw error;
      }
      if (otherTimeFor === card.id) setOtherTimeFor(null);
      // a send that failed says so whatever state the card is left in (it comes back to be sent again)
      if (result.outcome === "failed") toast(t.page.notSent, { tone: "error" });
      else
        decided(action, result, () => {
          if (result.outcome === "sent") toast(t.page.sent);
          else if (result.outcome === "sending") toast(t.page.sending);
          else if (result.outcome === "unknown") toast(t.page.unknown);
          // "Booked" / "Moved" only when the server did it (as in the app; it refuses with the reason otherwise)
          else if (action === "approve" && card.kind === "time_proposal" && card.slot) {
            if (MOVABLE.has(card.reason)) toast(t.page.moved);
            else if (BOOKABLE.has(card.reason)) toast(t.page.booked);
          }
        });
      await reload();
    });

  const decideProposal = (p: Proposal, action: "accept" | "drop") =>
    run(`${action}-${p.id}`, async () => {
      let result: DecideResult;
      try {
        result = await matters.decide({ matterId: id, target: "proposal", id: p.id, action, ...(action === "accept" ? { timeZone: zone } : {}) });
      } catch (error) {
        if (await refused(error)) return;
        throw error;
      }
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

  const finish = () =>
    run("finish", async () => {
      await matters.setStatus(id, "finish");
      setAsking(null);
      toast(t.page.finished);
      await reload();
    });

  /**
   * The email asking for another time is now a card to send: the proposed time
   * no longer waits (as in the app). A failed decline changes nothing else.
   */
  const otherTimeWritten = async () => {
    const cardId = otherTimeFor;
    setOtherTimeFor(null);
    if (cardId) await matters.decide({ matterId: id, target: "approval", id: cardId, action: "decline" }).catch(() => undefined);
    await reload();
  };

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
      // the first email, not a reply: its own words
      toast(r.outcome === "sent" ? t.result.sent : r.outcome === "failed" ? t.result.notSent : r.outcome === "sending" ? t.result.sending : t.result.unknownNoCopy, { tone: r.outcome === "failed" ? "error" : "ok" });
      await reload();
    });

  // the green is mixed with the theme's ink, so the small label is readable in light mode too
  const statusTone =
    m.status === "active" ? "bg-[#1fa37a]/12 text-[color:color-mix(in_srgb,#1fa37a_62%,var(--color-white))]" : m.status === "paused" ? "bg-warm/12 text-warm" : "bg-white/[0.07] text-white/60";

  return (
    <div className="space-y-4">
      {back}
      <header>
        <h2 className="text-[1.35rem] leading-snug font-semibold tracking-[-0.015em] break-words">{m.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${statusTone}`}>{t.status[m.status]}</span>
          {cards.length > 0 && <span className="rounded-full bg-warm/12 px-2.5 py-0.5 text-[0.75rem] font-semibold text-warm">{t.page.needYou(cards.length)}</span>}
        </div>
      </header>

      {m.meeting && (
        <Note tone="info" className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden />
            {t.page.meetingBooked(formatWhen(m.meeting.start, lang, zone))}
          </span>
          {calendarLink && (
            <Link href={calendarLink} className="shrink-0 rounded-md text-[0.84rem] font-medium whitespace-nowrap text-white underline underline-offset-2 hover:text-white/80">
              {t.page.seeCalendar}
            </Link>
          )}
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
      {/* "your copy shows whether it arrived" only with a copy, and not when the address refused the email (as in the app) */}
      {page.firstSend?.state === "unknown" && <Note tone="warning">{item?.copy && !item.firstSendInactive ? t.page.firstUnknown : t.page.firstUnknownNoCopy}</Note>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        {/* what needs the owner, then the emails */}
        <div className="min-w-0 space-y-4">
          <Panel title={t.page.cardsTitle}>
            {cards.length === 0 ? (
              <p className="text-[0.88rem] text-white/55">{t.page.noCards}</p>
            ) : (
              <>
                {/* a paused matter decides nothing: its cards say so, and show no buttons */}
                {!active && <p className="mb-3 text-[0.84rem] text-white/60">{t.page.pausedCards}</p>}
                <ul className="space-y-3">
                  {cards.map((card) => (
                    <CardItem
                      key={card.id}
                      card={card}
                      active={active}
                      busy={busy}
                      lang={lang}
                      zone={zone}
                      onDecide={(action) => void decideCard(card, action)}
                      onOtherTime={() => setOtherTimeFor(card.id)}
                    />
                  ))}
                </ul>
              </>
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

          <Thread emails={emails} bounced={item?.bounced ?? []} purged={!!item?.purgedAt} contacts={item?.contactList ?? []} lang={lang} zone={zone} />
        </div>

        {/* what the owner can do, and what happened */}
        <div className="min-w-0 space-y-4">
          {/* an ended matter is not asked about: the assistant only knows the running ones */}
          {running && (
            <Panel title={t.ask.titleMatter}>
              <AskPanel lang={lang} zone={zone} matterId={id} contactName={m.contacts[0]} onChanged={() => void reload()} onNewMatter={onNewMatter} />
            </Panel>
          )}

          {m.status === "active" && (
            <ContactActions
              // "Other time" starts the write box again, filled with the words to send
              key={otherTimeFor ? `other-${otherTimeFor}` : "contact"}
              matterId={id}
              contact={contact}
              hasMeeting={!!m.meeting}
              lang={lang}
              zone={zone}
              initialWords={otherTimeFor ? t.card.otherTimeText : ""}
              onWritten={otherTimeFor ? otherTimeWritten : undefined}
              onNotNow={otherTimeFor ? () => setOtherTimeFor(null) : undefined}
              onChanged={() => void reload()}
            />
          )}

          {page.address && running && <AddEmail address={page.address} />}

          {page.events.length > 0 && (
            <Panel title={t.timeline.title}>
              <ol>
                {page.events.map((e, i) => {
                  const detail = timelineDetail(e);
                  const label = timelineLabel(e, t.timeline);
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
                <Button variant="ghost" onClick={() => setAsking("finish")} disabled={busy !== null} className="-ml-2">
                  <CircleCheck className="h-4 w-4" aria-hidden />
                  {t.page.finish}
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
      {asking === "finish" && (
        <ConfirmDialog
          title={t.page.finishTitle}
          message={t.page.finishMessage}
          confirm={t.page.finishConfirm}
          keep={t.page.finishKeep}
          danger={false}
          busy={busy === "finish"}
          onConfirm={() => void finish()}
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

/**
 * One card waiting for the owner, as in the app: an email shown as an email,
 * and its choices. A time that can be booked also offers "Other time" (write
 * to them asking for another one). A time proposed while a meeting is booked
 * moves that meeting when approved. A card with a day and no clock time names
 * the day the assistant understood. On a matter that is not active (paused)
 * the card is shown without its choices: nothing is sent, booked or marked.
 */
function CardItem({
  card,
  active,
  busy,
  lang,
  zone,
  onDecide,
  onOtherTime,
}: {
  card: Card;
  /** The matter is active: only then does the card offer its choices. */
  active: boolean;
  busy: string | null;
  lang: Lang;
  zone: string;
  onDecide: (action: "approve" | "decline") => void;
  onOtherTime?: () => void;
}) {
  const t = useAs();
  const timed = card.kind === "time_proposal" && !!card.slot;
  const move = timed && MOVABLE.has(card.reason);
  const book = timed && !move && BOOKABLE.has(card.reason);
  const ownerEmail = card.kind === "reply_draft" && OWNER_EMAIL_REASONS.has(card.reason);
  const verb = move ? "move" : book ? "book" : ownerEmail ? "owner_email" : card.kind === "reply_draft" || card.kind === "goal_reached" ? card.kind : "default";
  // information only: one button that marks it as read (nothing is sent or booked)
  const info = verb === "default";
  const title = ownerEmail
    ? t.card.kind.owner_email
    : card.reason === "owner_confirmed"
      ? t.card.kind.owner_confirmed
      : card.reason === "booked_change"
        ? t.card.kind.booked_change
        : (t.card.kind[card.kind] ?? t.card.kind.other);
  // a day without a clock time: the reason speaks of the day, and the day is shown
  const dayOnly = card.kind === "time_proposal" && !card.slot && !!card.day;
  // the limit wording that fits an email waiting to be sent (as in the app)
  const reason = card.reason ? ((dayOnly && t.card.reasonDay[card.reason]) || (card.kind === "reply_draft" && t.card.reasonDraft[card.reason]) || t.card.reason[card.reason]) : undefined;
  // its last send failed and it waits again (its reason says so itself when that is why it is here)
  const sendFailed = card.kind === "reply_draft" && card.sendOutcome === "failed" && card.reason !== "send_failed";
  return (
    <li className={`rounded-xl border p-3.5 ${info ? "border-white/[0.08]" : "border-warm/25 bg-warm/[0.03]"}`}>
      <p className="text-[0.95rem] font-semibold">{title}</p>
      {reason && <p className="mt-1 text-[0.84rem] text-white/60">{reason}</p>}
      {sendFailed && (
        <Note tone="warning" className="mt-2">
          {t.card.sendFailed}
        </Note>
      )}
      {card.from && <p className="mt-1 text-[0.8rem] [overflow-wrap:anywhere] text-white/55">{card.kind === "bounce" ? t.card.address(card.from) : t.card.from(card.from)}</p>}
      {card.slot && <p className="mt-2 text-[0.92rem] font-medium">{t.card.slot(formatWhen(card.slot.start, lang, zone))}</p>}
      {dayOnly && card.day && <p className="mt-2 text-[0.92rem] font-medium">{t.card.day(formatDay(card.day, lang))}</p>}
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
      {active && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant={info ? "secondary" : "primary"} onClick={() => onDecide("approve")} busy={busy === `approve-${card.id}`} disabled={busy !== null}>
            {info ? t.card.markRead : t.card.approve[verb]}
          </Button>
          {book && onOtherTime && (
            <Button onClick={onOtherTime} disabled={busy !== null}>
              {t.card.otherTime}
            </Button>
          )}
          {!info && (
            <Button onClick={() => onDecide("decline")} busy={busy === `decline-${card.id}`} disabled={busy !== null}>
              {t.card.decline[verb]}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * On a running matter: move the booked meeting (the server reads the new time;
 * only "Move it" moves it) and write to the contact (an email card to check
 * and send). Nothing here sends an email.
 */
function ContactActions({
  matterId,
  contact,
  hasMeeting,
  lang,
  zone,
  initialWords = "",
  onWritten,
  onNotNow,
  onChanged,
}: {
  matterId: string;
  contact: string;
  hasMeeting: boolean;
  lang: Lang;
  zone: string;
  /** "Other time": the write box starts with these words, in view and ready to send. */
  initialWords?: string;
  /** Runs once the email card is made (instead of onChanged): "Other time" then declines the time card. */
  onWritten?: () => Promise<void>;
  /** "Other time" given up: the time card keeps waiting. */
  onNotNow?: () => void;
  onChanged: () => void;
}) {
  const t = useAs();
  const toast = useToast();
  const { busy, run } = useRunner<"check" | "move" | "write">();
  const [when, setWhen] = useState("");
  const [proposed, setProposed] = useState<{ start: string; free: boolean } | null>(null);
  const [moveNote, setMoveNote] = useState<string | null>(null);
  const [words, setWords] = useState(initialWords);
  const [writeNote, setWriteNote] = useState<string | null>(null);
  const writeBox = useRef<HTMLDivElement>(null);

  // started from "Other time": bring the filled box into view and put the cursor in it
  useEffect(() => {
    if (!initialWords) return;
    writeBox.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    const field = writeBox.current?.querySelector("textarea");
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [initialWords]);

  /** A refusal (the meeting is gone, the matter was paused elsewhere) shows its reason, and the page reads itself again. */
  const fresh = async <T,>(work: Promise<T>): Promise<T> => {
    try {
      return await work;
    } catch (error) {
      if (isStaleDecision(error)) onChanged();
      throw error;
    }
  };

  const check = () =>
    run("check", async () => {
      if (!when.trim()) return;
      const read = await fresh(matters.readNewTime(matterId, when));
      setProposed(read.slot ? { start: read.slot.start, free: read.free } : null);
      setMoveNote(read.slot ? null : read.question);
    });

  const move = () =>
    run("move", async () => {
      if (!proposed) return;
      const moved = await fresh(matters.moveMeeting(matterId, proposed.start));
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
      const written = await fresh(matters.message(matterId, words));
      if (!written.id) {
        setWriteNote(written.question);
        return;
      }
      setWords("");
      setWriteNote(null);
      toast(t.contact.written);
      if (onWritten) await onWritten();
      else onChanged();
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
          {/* always in the page, so the assistant's question is announced */}
          <div aria-live="polite">{moveNote && <p className="mt-3 text-[0.88rem]">{moveNote}</p>}</div>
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
      <div ref={writeBox}>
        <Panel title={t.contact.title}>
          <TextBox label={t.contact.label(contact)} placeholder={t.contact.placeholder} value={words} onChange={setWords} max={ANSWER_CHARS} onSubmit={() => void write()} disabled={busy !== null} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => void write()} busy={busy === "write"} disabled={busy !== null || !words.trim()}>
              {t.contact.write}
            </Button>
            {onNotNow && (
              <Button variant="ghost" onClick={onNotNow} disabled={busy !== null}>
                {t.ask.notNow}
              </Button>
            )}
          </div>
          <div aria-live="polite">{writeNote && <p className="mt-3 text-[0.88rem]">{writeNote}</p>}</div>
        </Panel>
      </div>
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
