"use client";

/*
 * The summary inbox (the app's SummaryInboxScreen): summaries waiting for a
 * meeting (File under a suggestion, Choose a meeting, Keep, Delete), the ones
 * filed recently, and the refused emails of the last 30 days (counts only).
 */

import { useEffect, useState } from "react";
import { ChevronRight, FileText, Inbox, RefreshCw } from "lucide-react";
import {
  PROVIDER_DAYS,
  knownList,
  listError,
  listLoading,
  loadSummaryList,
  refreshSummaryStatus,
  summaryActions,
  syncFathom,
  useSummaries,
  type SummaryError,
  type SummaryRow,
} from "@/lib/agenda/summaries";
import { attachTargetFor, entryFacts, errorKey, fileUnderSuggestions, inboxView, refusedDayRows, suggestionKey, summaryTitle, type AttachTarget } from "@/lib/agenda/summariesModel";
import { useSt } from "@/lib/agenda/summariesI18n";
import { Button, Spinner, useToast } from "../ui";
import { AttachDialog } from "./AttachDialog";
import { Banner, Card, CardTitle, Confirm, ErrorBlock, Muted, TierChip, useSummaryFormat } from "./shared";

export function InboxPanel({ onOpen, onSetup }: { onOpen: (summaryId: string) => void; onSetup: () => void }) {
  const t = useSt();
  const sum = useSummaries();
  const [showRefused, setShowRefused] = useState(false);
  const [attach, setAttach] = useState<AttachTarget | null>(null);
  const waiting = knownList(sum, "inbox");
  const recent = knownList(sum, "recent");
  const refused = knownList(sum, "refused");

  const reload = () => {
    refreshSummaryStatus().catch(() => {});
    loadSummaryList("inbox").catch(() => {});
    loadSummaryList("recent").catch(() => {});
    if (showRefused) loadSummaryList("refused").catch(() => {});
  };

  useEffect(() => {
    loadSummaryList("inbox").catch(() => {});
    loadSummaryList("recent").catch(() => {});
    // a connected Fathom: ask it for recent recordings, then read the lists again when any came in
    syncFathom()
      .then((r) => {
        if (r && r.imported > 0) {
          loadSummaryList("inbox").catch(() => {});
          loadSummaryList("recent").catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const { view, error } = inboxView({ status: sum.status, statusError: sum.statusError, waiting: waiting?.items ?? null, waitingError: listError(sum, "inbox"), recent: recent?.items ?? null, recentError: listError(sum, "recent") });
  const busy = listLoading(sum, "inbox") || listLoading(sum, "recent");

  if (view === "loading") return <Spinner label={t("common.loading")} />;
  if (view === "unavailable")
    return (
      <Card className="text-center" data-summaries-unavailable>
        <p className="text-[1rem] font-semibold">{t("common.unavailable.title")}</p>
        <Muted className="mt-1">{t("common.unavailable.body")}</Muted>
      </Card>
    );
  if (view === "error") return <ErrorBlock error={error} onRetry={reload} />;

  return (
    <div className="space-y-4" data-summaries-inbox={view}>
      <div className="flex items-center justify-end gap-2">
        <Button variant="ghost" onClick={reload} busy={busy} data-inbox-refresh>
          {!busy && <RefreshCw className="h-4 w-4" aria-hidden />}
          {t("inbox.refresh")}
        </Button>
      </div>

      {view === "empty" ? (
        <Card className="flex flex-col items-center py-10 text-center" data-inbox-empty>
          <span aria-hidden className="grid h-12 w-12 place-items-center rounded-xl bg-white/[0.06] text-white/60">
            <Inbox className="h-6 w-6" />
          </span>
          <p className="mt-3 text-[1rem] font-semibold">{t("inbox.empty.title")}</p>
          <Muted className="mt-1 max-w-[440px]">{t("inbox.empty.body")}</Muted>
          <Button variant="primary" className="mt-5" onClick={onSetup}>
            {t("inbox.empty.action")}
          </Button>
        </Card>
      ) : (
        <>
          <section data-inbox-waiting>
            <h2 className="mb-2 px-1 text-[0.95rem] font-semibold">{t("inbox.waiting.title")}</h2>
            {(waiting?.items.length ?? 0) === 0 ? (
              <Card>
                <Muted>{t("inbox.waiting.empty")}</Muted>
              </Card>
            ) : (
              <ul className="space-y-3">
                {waiting?.items.map((item) => (
                  <WaitingCard key={item.summaryId} item={item} onOpen={() => onOpen(item.summaryId)} onChoose={() => setAttach(attachTargetFor(item))} />
                ))}
              </ul>
            )}
            {waiting?.hasMore && <p className="mt-2 px-1 text-[0.78rem] text-white/45">{t("inbox.more", { count: waiting.items.length })}</p>}
          </section>

          <section data-inbox-recent>
            <h2 className="mb-2 px-1 text-[0.95rem] font-semibold">{t("inbox.recent.title")}</h2>
            {recent === null ? (
              listError(sum, "recent") ? (
                <ErrorBlock error={listError(sum, "recent")} onRetry={() => loadSummaryList("recent").catch(() => {})} />
              ) : (
                <Spinner label={t("common.loading")} />
              )
            ) : recent.items.length === 0 ? (
              <Card>
                <Muted>{t("inbox.recent.empty")}</Muted>
              </Card>
            ) : (
              <ul className="surface divide-y divide-white/[0.06] overflow-hidden rounded-2xl">
                {recent.items.map((item) => (
                  <RecentRow key={item.summaryId} item={item} onOpen={() => onOpen(item.summaryId)} />
                ))}
              </ul>
            )}
            {recent?.hasMore && <p className="mt-2 px-1 text-[0.78rem] text-white/45">{t("inbox.more", { count: recent.items.length })}</p>}
          </section>
        </>
      )}

      <section data-inbox-refused>
        <Button
          variant="ghost"
          className="-ml-3"
          aria-expanded={showRefused}
          onClick={() => {
            if (!showRefused) loadSummaryList("refused").catch(() => {});
            setShowRefused(!showRefused);
          }}
          data-refused-toggle
        >
          {t(showRefused ? "inbox.refused.hide" : "inbox.refused.show")}
        </Button>
        {showRefused && <RefusedList items={refused?.items ?? null} error={listError(sum, "refused")} />}
      </section>

      <div className="flex justify-center pt-2">
        <Button variant="ghost" onClick={onSetup} data-open-setup>
          {t("inbox.openSetup")}
        </Button>
      </div>

      {attach && <AttachDialog target={attach} onClose={() => setAttach(null)} />}
    </div>
  );
}

function WaitingCard({ item, onOpen, onChoose }: { item: SummaryRow; onOpen: () => void; onChoose: () => void }) {
  const t = useSt();
  const toast = useToast();
  const f = useSummaryFormat();
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const title = summaryTitle(item) ?? t("common.untitled");
  const suggestions = fileUnderSuggestions(item);

  const run = async (key: string, action: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try {
      await action();
      toast(done);
    } catch (e) {
      toast(t(errorKey(e as SummaryError)), { tone: "error" });
      setBusy(null);
    }
  };

  return (
    <li className="surface rounded-2xl p-4" data-waiting-card={item.summaryId}>
      <button type="button" onClick={onOpen} className="group flex w-full items-start gap-3 text-left" aria-label={t("meeting.open", { title })}>
        <FileText className="mt-0.5 h-5 w-5 shrink-0 text-white/45" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[0.95rem] leading-snug font-semibold break-words group-hover:underline">{title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-[0.76rem] text-white/50">
            <TierChip tier={item.tier} />
            <span>{t("common.received", { time: f.when(item.receivedAt) })}</span>
            <span>{item.summaryDate ? t("common.summaryDate", { date: f.day(item.summaryDate) }) : t("common.noSummaryDate")}</span>
          </span>
        </span>
        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-white/40" aria-hidden />
      </button>
      {item.inboxReason && <p className="mt-3 text-[0.84rem] leading-relaxed text-white/70">{t(`common.inboxReason.${item.inboxReason}`)}</p>}
      {item.inboxReason === "not_addressed_to_you" && <p className="mt-1 text-[0.8rem] text-white/50">{t("inbox.noSuggestions")}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {suggestions.map((sug) => {
          const key = suggestionKey(sug);
          return (
            <Button key={key} variant="primary" busy={busy === key} disabled={!!busy && busy !== key} onClick={() => run(key, () => summaryActions.attach(item.summaryId, sug.meetingId, sug.occurrenceDate), t("inbox.filed", { title: sug.title }))} data-file-under>
              <span className="max-w-[260px] truncate">{t("inbox.fileUnder", { title: sug.title || f.when(sug.startAt) })}</span>
            </Button>
          );
        })}
        <Button disabled={!!busy} onClick={onChoose} data-choose-meeting>
          {t("inbox.choose")}
        </Button>
        <Button variant="ghost" busy={busy === "keep"} disabled={!!busy && busy !== "keep"} onClick={() => run("keep", () => summaryActions.keep(item.summaryId), t("inbox.kept"))} data-keep>
          {t("inbox.keep")}
        </Button>
        <Button variant="ghost" className="text-accent-soft hover:text-accent" disabled={!!busy} onClick={() => setDeleting(true)} data-delete>
          {t("common.delete.action")}
        </Button>
      </div>
      {deleting && <DeleteSummary summaryId={item.summaryId} onClose={() => setDeleting(false)} />}
    </li>
  );
}

function RecentRow({ item, onOpen }: { item: SummaryRow; onOpen: () => void }) {
  const t = useSt();
  const f = useSummaryFormat();
  const title = summaryTitle(item) ?? t("common.untitled");
  const facts = entryFacts(item.commitments);
  return (
    <li data-recent-row={item.summaryId}>
      <button type="button" onClick={onOpen} className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]" aria-label={t("meeting.open", { title })}>
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-white/45" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9rem] font-medium">{title}</span>
          <span className="mt-0.5 block truncate text-[0.78rem] text-white/55">
            {item.status === "matched" && item.match ? t("inbox.recent.filedUnder", { title: item.match.meetingSnapshot.title }) : t("inbox.recent.kept")}
            {" · "}
            {f.when(item.receivedAt)}
          </span>
          {facts.length > 0 && <span className="mt-0.5 block text-[0.76rem] text-white/45">{facts.map((r) => t(r)).join(" · ")}</span>}
        </span>
        <span className="shrink-0 max-sm:hidden">
          <TierChip tier={item.tier} />
        </span>
        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-white/40" aria-hidden />
      </button>
    </li>
  );
}

function RefusedList({ items, error }: { items: SummaryRow[] | null; error: SummaryError | null }) {
  const t = useSt();
  const f = useSummaryFormat();
  if (items === null) return error ? <ErrorBlock error={error} onRetry={() => loadSummaryList("refused").catch(() => {})} /> : <Spinner label={t("common.loading")} />;
  const rows = refusedDayRows(items);
  return (
    <Card className="mt-2" data-refused-list>
      <CardTitle>{t("inbox.refused.title")}</CardTitle>
      {rows.length === 0 ? (
        <Muted>{t("inbox.refused.empty")}</Muted>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.day} className="rounded-xl border border-white/[0.08] p-3" data-refused-day={r.day}>
              <p className="text-[0.88rem] font-medium">{t("inbox.refused.row", { count: r.count, day: f.day(r.day) })}</p>
              {r.reason && (
                <>
                  <p className="mt-1 text-[0.84rem] text-white/80">{t(`common.refusedReason.${r.reason}.title`)}</p>
                  <p className="mt-0.5 text-[0.8rem] text-white/60">{t(`common.refusedReason.${r.reason}.body`)}</p>
                  <p className="mt-0.5 text-[0.8rem] text-white/60">{t(`common.refusedReason.${r.reason}.action`)}</p>
                </>
              )}
              <p className="mt-1 text-[0.76rem] text-white/45">{r.senderDomain ? t("common.refusedFrom", { domain: r.senderDomain }) : t("common.refusedFromUnknown")}</p>
            </li>
          ))}
        </ul>
      )}
      <Banner className="mt-3">{t("common.refusedNotStored")}</Banner>
    </Card>
  );
}

export function DeleteSummary({ summaryId, onClose, onDeleted, keepTasks = false }: { summaryId: string; onClose: () => void; onDeleted?: () => void; keepTasks?: boolean }) {
  const t = useSt();
  const toast = useToast();
  return (
    <Confirm
      title={t(keepTasks ? "commitments.keep.deleteTitle" : "common.delete.title")}
      body={t(keepTasks ? "commitments.keep.deleteBody" : "common.delete.body", { providerDays: PROVIDER_DAYS })}
      confirm={t(keepTasks ? "commitments.keep.deleteConfirm" : "common.delete.confirm")}
      danger
      onClose={onClose}
      onConfirm={async () => {
        try {
          await summaryActions.remove(summaryId);
          toast(t(keepTasks ? "commitments.keep.deleted" : "common.delete.done"));
          onClose();
          onDeleted?.();
        } catch (e) {
          toast(t(errorKey(e as SummaryError)), { tone: "error" });
        }
      }}
    />
  );
}
