"use client";

/*
 * "Notetaker summary" in a meeting's details (the app's MeetingSummaries): the
 * summaries filed under this meeting (for a series, under this date), the
 * copies of one meeting as one entry, and Review commitments. Shown only to an
 * account that has meeting summaries.
 */

import { useEffect } from "react";
import Link from "next/link";
import { ClipboardList, FileText } from "lucide-react";
import { useHref } from "@/lib/language";
import { knownList, loadSummaryList, summariesAvailable, useSummaries } from "@/lib/agenda/summaries";
import { canReview, copyLabels, entryLabel, summaryGroups, summaryTitle } from "@/lib/agenda/summariesModel";
import { useSt } from "@/lib/agenda/summariesI18n";
import { useSummaryFormat } from "./shared";

export function MeetingSummaries({ meetingId, occurrenceKey }: { meetingId: string; occurrenceKey: string }) {
  const t = useSt();
  const href = useHref();
  const f = useSummaryFormat();
  const sum = useSummaries();
  const available = summariesAvailable(sum.status);

  useEffect(() => {
    if (available) loadSummaryList("meeting", meetingId).catch(() => {});
  }, [available, meetingId]);

  if (!available) return null;
  const items = (knownList(sum, "meeting", meetingId)?.items ?? []).filter((i) => i.status === "matched" && i.match?.meetingId === meetingId && (occurrenceKey === "" || (i.match.occurrenceDate ?? occurrenceKey) === occurrenceKey));
  const groups = summaryGroups(items);
  if (groups.length === 0) return null;
  const page = href("/app/summaries");

  return (
    <section className="mt-4" data-meeting-summaries>
      <h3 className="mb-2 text-[0.8rem] text-white/55">{t("meeting.title", { count: groups.length })}</h3>
      <ul className="space-y-1.5">
        {groups.map((g) => {
          const title = summaryTitle(g.primary) ?? t("common.untitled");
          const labels = g.copies.length > 1 ? copyLabels(g.copies) : [];
          return (
            <li key={g.key} className="rounded-lg border border-white/[0.08] px-3 py-2.5" data-meeting-summary={g.primary.summaryId}>
              <Link href={`${page}?s=${encodeURIComponent(g.primary.summaryId)}`} aria-label={t("meeting.open", { title })} className="flex items-start gap-3 hover:text-white">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-white/45" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9rem] font-medium">{title}</span>
                  <span className="mt-0.5 block text-[0.76rem] text-white/50">
                    {t("meeting.received", { time: f.when(g.primary.receivedAt) })}
                    {labels.length > 0 && ` · ${labels.map((l) => t(l)).join(", ")}`}
                  </span>
                </span>
              </Link>
              {canReview(g.primary, available) && (
                <Link
                  href={`${page}?s=${encodeURIComponent(g.primary.summaryId)}&review=1`}
                  className="mt-2 ml-7 inline-flex h-8 items-center gap-2 rounded-full border border-[#1fa37a]/40 bg-[#1fa37a]/[0.1] px-3 text-[0.8rem] font-medium text-[color:color-mix(in_srgb,#1fa37a_62%,var(--color-white))] hover:bg-[#1fa37a]/[0.2]"
                  data-meeting-review
                >
                  <ClipboardList className="h-3.5 w-3.5" aria-hidden />
                  {t(entryLabel(g.primary.commitments))}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
