"use client";

/*
 * One summary (the app's SummaryViewScreen): where it came from and how it was
 * checked, the meeting it is filed under (Move, Not this meeting, Choose,
 * Keep), the copies of the same meeting as tabs, the text in its sections
 * (links stay plain text, nothing is rendered as HTML), email details, how
 * long it is kept, Copy text and Delete. No Share button on the website.
 */

import { useEffect, useState } from "react";
import { ArrowLeft, Check, Circle, ClipboardList, Copy, TriangleAlert } from "lucide-react";
import { useSummaries, knownList, loadSummary, loadSummaryList, summariesAvailable, summaryActions, type SummaryDetail, type SummaryError } from "@/lib/agenda/summaries";
import {
  attachTargetFor,
  canReview,
  copiesOf,
  copyLabels,
  entryFacts,
  entryLabel,
  errorKey,
  hasPlainLinks,
  itemView,
  keptUntil,
  looksTruncated,
  matchLine,
  originLines,
  summaryTitle,
  trustNoteKeys,
  viewActions,
  viewSections,
  type AttachTarget,
} from "@/lib/agenda/summariesModel";
import { useSt } from "@/lib/agenda/summariesI18n";
import { Button, Spinner, useToast } from "../ui";
import { AttachDialog } from "./AttachDialog";
import { DeleteSummary } from "./InboxPanel";
import { Banner, Card, Confirm, ErrorBlock, HelpDialog, Muted, TierChip, copyText, useSummaryFormat } from "./shared";

export function SummaryView({ summaryId, onBack, onOpen, onReview }: { summaryId: string; onBack: () => void; onOpen: (id: string) => void; onReview: () => void }) {
  const t = useSt();
  const sum = useSummaries();
  const detail = sum.details[summaryId] ?? null;
  const error = sum.detailErrors[summaryId] ?? null;

  useEffect(() => {
    loadSummary(summaryId).catch(() => {});
  }, [summaryId]);

  const meetingId = detail?.status === "matched" ? (detail.match?.meetingId ?? null) : null;
  useEffect(() => {
    if (meetingId) loadSummaryList("meeting", meetingId).catch(() => {});
  }, [meetingId]);

  const back = (
    <Button variant="ghost" className="-ml-3" onClick={onBack} data-summary-back>
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {t("back")}
    </Button>
  );

  if (!detail) {
    if (error?.reason === "not_found")
      return (
        <div className="mx-auto max-w-[760px] space-y-3">
          {back}
          <Card data-summary-gone>
            <p className="text-[1rem] font-semibold">{t("view.notFound")}</p>
            <Muted className="mt-1">{t("view.notFoundBody")}</Muted>
          </Card>
        </div>
      );
    if (error)
      return (
        <div className="mx-auto max-w-[760px] space-y-3">
          {back}
          <ErrorBlock error={error} onRetry={() => loadSummary(summaryId).catch(() => {})} />
        </div>
      );
    return <Spinner label={t("view.loading")} />;
  }

  const copies = meetingId ? copiesOf(knownList(sum, "meeting", meetingId)?.items ?? null, summaryId) : [];
  return (
    <div className="mx-auto max-w-[760px] space-y-4" data-summary-view={summaryId}>
      {back}
      {copies.length > 1 && (
        <div>
          <p className="mb-1.5 text-[0.8rem] text-white/55">{t("view.copiesNote", { count: copies.length })}</p>
          <div role="tablist" aria-label={t("view.copiesLabel")} className="flex flex-wrap gap-2">
            {copies.map((c, i) => {
              const label = t(copyLabels(copies)[i]);
              const on = c.summaryId === summaryId;
              return (
                <button
                  key={c.summaryId}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  title={t("view.copyTab", { name: label })}
                  onClick={() => !on && onOpen(c.summaryId)}
                  className={`h-9 rounded-full border px-3.5 text-[0.84rem] transition-colors ${on ? "border-transparent bg-white/[0.13] font-medium text-white" : "border-white/12 text-white/70 hover:border-white/25 hover:text-white"}`}
                  data-copy-tab={c.summaryId}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <Body detail={detail} onBack={onBack} onReview={onReview} available={summariesAvailable(sum.status)} />
    </div>
  );
}

function Body({ detail: d, onBack, onReview, available }: { detail: SummaryDetail; onBack: () => void; onReview: () => void; available: boolean }) {
  const t = useSt();
  const toast = useToast();
  const f = useSummaryFormat();
  const [attach, setAttach] = useState<AttachTarget | null>(null);
  const [detaching, setDetaching] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [help, setHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const title = summaryTitle(d) ?? t("common.untitled");
  const actions = viewActions(d);
  const until = keptUntil(d);
  const sections = viewSections(d);
  const trust = trustNoteKeys(d);

  const keep = async () => {
    setBusy(true);
    try {
      await summaryActions.keep(d.summaryId);
      toast(t("inbox.kept"));
    } catch (e) {
      toast(t(errorKey(e as SummaryError)), { tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <TierChip tier={d.tier} />
          <span className="text-[0.76rem] text-white/50">{t(`common.status.${d.status}`)}</span>
        </div>
        <h2 className="mt-2 text-[1.2rem] leading-snug font-semibold break-words" data-summary-title>
          {title}
        </h2>
        <ul className="mt-2 space-y-0.5 text-[0.82rem] text-white/60">
          {originLines(d, f.when(d.receivedAt)).map((r) => (
            <li key={r.key}>{t(r)}</li>
          ))}
          <li>{d.summaryDate ? t("common.summaryDate", { date: f.day(d.summaryDate) }) : t("common.noSummaryDate")}</li>
        </ul>
        {trust.length > 0 && (
          <Banner tone="warn" className="mt-3">
            {trust.map((k) => (
              <p key={k}>{t(k)}</p>
            ))}
          </Banner>
        )}
        {d.status === "inbox" && d.inboxReason && <Muted className="mt-3">{t(`common.inboxReason.${d.inboxReason}`)}</Muted>}
        <p className="mt-3 text-[0.88rem] text-white/85" data-match-line>
          {t(matchLine(d, (iso) => f.when(iso)))}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.move && (
            <Button onClick={() => setAttach(attachTargetFor(d))} data-move>
              {t("view.move")}
            </Button>
          )}
          {actions.notThisMeeting && (
            <Button variant="ghost" onClick={() => setDetaching(true)} data-not-this-meeting>
              {t("view.notThisMeeting")}
            </Button>
          )}
          {actions.choose && (
            <Button variant={d.status === "inbox" ? "primary" : "secondary"} onClick={() => setAttach(attachTargetFor(d))} data-choose>
              {t("view.choose")}
            </Button>
          )}
          {actions.keep && (
            <Button variant="ghost" busy={busy} onClick={keep} data-keep>
              {t("view.keep")}
            </Button>
          )}
        </div>
        {canReview(d, available) && (
          <div className="mt-4 border-t border-white/[0.07] pt-4">
            <Button variant="task" onClick={onReview} data-review>
              <ClipboardList className="h-4 w-4" aria-hidden />
              {t(entryLabel(d.commitments))}
            </Button>
            {entryFacts(d.commitments).length > 0 && <p className="mt-1.5 text-[0.78rem] text-white/50">{entryFacts(d.commitments).map((r) => t(r)).join(" · ")}</p>}
          </div>
        )}
      </Card>

      <Banner>{t("common.notAttended")}</Banner>
      {looksTruncated(d) && (
        <Banner tone="warn">
          <p>{t("view.truncated")}</p>
          <p className="text-white/60">{t("view.truncatedHint")}</p>
        </Banner>
      )}
      {hasPlainLinks(d) && <Muted className="px-1 text-white/50!">{t("view.linksPlain")}</Muted>}

      <Card data-summary-text>
        {sections.map((sec) => (
          <section key={sec.id} className="mt-5 first:mt-0" data-section={sec.kind}>
            {(sec.heading || sec.headingKey) && <h3 className="mb-1.5 text-[0.95rem] font-semibold">{sec.heading ?? t(sec.headingKey as string)}</h3>}
            {sec.derived && <p className="mb-2 text-[0.76rem] text-white/45">{t("view.tldrNote")}</p>}
            <div className="space-y-2">
              {sec.blocks.map((b) =>
                b.kind === "text" ? (
                  <p key={b.key} className="text-[0.9rem] leading-relaxed break-words whitespace-pre-line text-white/80">
                    {b.text}
                  </p>
                ) : (
                  <ItemLine key={b.key} text={b.text} item={b.item} />
                ),
              )}
            </div>
          </section>
        ))}
      </Card>

      <details className="surface rounded-2xl px-4 py-3 sm:px-5" data-email-details>
        <summary className="cursor-pointer text-[0.9rem] font-medium">{t("view.emailHeading")}</summary>
        <ul className="mt-2 space-y-1 text-[0.84rem] break-words text-white/70">
          {d.subject && <li>{t("view.subject", { subject: d.subject })}</li>}
          {d.fromAddress && <li>{t("view.from", { address: d.fromAddress })}</li>}
          <li>{t("common.received", { time: f.when(d.receivedAt) })}</li>
        </ul>
      </details>

      {until && (
        <p className="px-1 text-[0.8rem] text-white/55">
          {t("view.keptUntil", { date: f.date(until) })}{" "}
          <button type="button" className="underline underline-offset-2 hover:text-white" onClick={() => setHelp(true)}>
            {t("view.retentionLink")}
          </button>
        </p>
      )}

      <div className="flex flex-wrap gap-2 pb-4">
        <Button onClick={async () => toast((await copyText(d.text)) ? t("view.copied") : t("common.copyFailed"), { tone: "ok" })} data-copy-text>
          <Copy className="h-4 w-4" aria-hidden />
          {t("view.copyText")}
        </Button>
        <Button variant="ghost" className="text-accent-soft hover:text-accent" onClick={() => setDeleting(true)} data-delete>
          {t("common.delete.action")}
        </Button>
      </div>

      {attach && <AttachDialog target={attach} onClose={() => setAttach(null)} />}
      {detaching && (
        <Confirm
          title={t("view.notThisMeetingTitle")}
          body={t("view.notThisMeetingBody")}
          confirm={t("view.notThisMeetingConfirm")}
          onClose={() => setDetaching(false)}
          onConfirm={async () => {
            try {
              await summaryActions.detach(d.summaryId);
              toast(t("view.detached"));
              setDetaching(false);
            } catch (e) {
              toast(t(errorKey(e as SummaryError)), { tone: "error" });
            }
          }}
        />
      )}
      {deleting && <DeleteSummary summaryId={d.summaryId} onClose={() => setDeleting(false)} onDeleted={onBack} />}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
    </>
  );
}

function ItemLine({ text, item }: { text: string; item: SummaryDetail["sections"][number]["items"][number] }) {
  const t = useSt();
  const v = itemView(item);
  return (
    <div className="flex items-start gap-2.5" data-item={item.id}>
      <span className="mt-1 text-white/45" aria-label={v.checkKey ? t(v.checkKey) : undefined} role={v.checkKey ? "img" : undefined}>
        {item.checked ? <Check className="h-3.5 w-3.5 text-[#1fa37a]" /> : item.checked === false ? <span className="block h-3.5 w-3.5 rounded-[4px] border border-white/40" /> : <Circle className="h-1.5 w-1.5 translate-y-1 fill-current" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-[0.9rem] leading-relaxed break-words ${item.checked ? "text-white/55 line-through" : "text-white/85"}`}>{text}</p>
        {v.meta.length > 0 && <p className="text-[0.76rem] text-white/50">{v.meta.map((r) => t(r)).join(" · ")}</p>}
        {v.warningKey && (
          <p className="mt-0.5 flex items-center gap-1.5 text-[0.76rem] text-warm">
            <TriangleAlert className="h-3 w-3" aria-hidden />
            {t(v.warningKey)}
          </p>
        )}
      </div>
    </div>
  );
}
