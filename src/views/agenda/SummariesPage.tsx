"use client";

/*
 * Meeting summaries (W2): the summary inbox, address and setup, one summary,
 * and its suggested tasks. The sub-page lives in the address, so a link from a
 * notification (?s=<id>) or a meeting opens the right one and Back works.
 */

import { useState } from "react";
import { CircleHelp } from "lucide-react";
import { AgendaFrame } from "@/components/agenda/Frame";
import { CommitmentsPage } from "@/components/agenda/summaries/Commitments";
import { ConnectPanel } from "@/components/agenda/summaries/ConnectPanel";
import { InboxPanel } from "@/components/agenda/summaries/InboxPanel";
import { HelpDialog, useSummaryRoute } from "@/components/agenda/summaries/shared";
import { SummaryView } from "@/components/agenda/summaries/SummaryView";
import { IconButton } from "@/components/agenda/ui";
import { useSummaries } from "@/lib/agenda/summaries";
import { useSt } from "@/lib/agenda/summariesI18n";

export function SummariesPage() {
  const t = useSt();
  const [help, setHelp] = useState(false);
  return (
    <AgendaFrame
      title={t("row.title")}
      actions={
        <IconButton label={t("help.open")} onClick={() => setHelp(true)} data-summaries-help-open>
          <CircleHelp className="h-[18px] w-[18px]" />
        </IconButton>
      }
    >
      <Summaries />
      {help && <HelpDialog onClose={() => setHelp(false)} />}
    </AgendaFrame>
  );
}

function Summaries() {
  const t = useSt();
  const sum = useSummaries();
  const { route, go } = useSummaryRoute();

  if (route.kind === "summary") {
    const list = () => go({ kind: "list", tab: "inbox" });
    return route.review ? (
      <CommitmentsPage key={route.id} summaryId={route.id} onBack={() => go({ kind: "summary", id: route.id, review: false })} onDeleted={list} />
    ) : (
      <SummaryView key={route.id} summaryId={route.id} onBack={list} onOpen={(id) => go({ kind: "summary", id, review: false }, { replace: true })} onReview={() => go({ kind: "summary", id: route.id, review: true })} />
    );
  }

  const waiting = sum.status?.inboxCount ?? 0;
  return (
    <div className="mx-auto w-full max-w-[860px]" data-summaries-page={route.tab}>
      <div role="tablist" aria-label={t("row.title")} className="mb-4 grid grid-cols-2 gap-0.5 rounded-lg border border-white/10 bg-white/[0.03] p-0.5 sm:inline-grid">
        {(["inbox", "setup"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={route.tab === tab}
            onClick={() => go({ kind: "list", tab }, { replace: true })}
            data-summaries-tab={tab}
            className={`min-h-8 rounded-md px-3 py-1 text-[0.82rem] leading-tight font-medium transition-colors ${route.tab === tab ? "bg-white/[0.12] text-white" : "text-white/60 hover:text-white"}`}
          >
            {tab === "inbox" ? (waiting > 0 ? `${t("tabs.inbox")} (${waiting})` : t("tabs.inbox")) : t("tabs.setup")}
          </button>
        ))}
      </div>
      {route.tab === "setup" ? (
        <ConnectPanel onOpenInbox={() => go({ kind: "list", tab: "inbox" }, { replace: true })} />
      ) : (
        <InboxPanel onOpen={(id) => go({ kind: "summary", id, review: false })} onSetup={() => go({ kind: "list", tab: "setup" }, { replace: true })} />
      )}
    </div>
  );
}
