"use client";

/*
 * Suggested tasks from a filed or kept summary (the app's
 * SummaryCommitmentsScreen): the action items as written (free) or suggested
 * by AI (1 AI action, the first time only, after a one-time notice), each with
 * the sentence it came from. Edit, accept (the server creates the task, with
 * its reminder), drop, restore, undo. Nothing becomes a task until accepted.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ClipboardCheck, Pencil, TriangleAlert, Undo2 } from "lucide-react";
import { useHref } from "@/lib/language";
import { useA } from "@/lib/agenda/i18n";
import { useAgenda } from "@/lib/agenda/store";
import {
  decideCommitments,
  getCommitments,
  loadSummary,
  prepareCommitments,
  summariesAvailable,
  useSummaries,
  type CommitmentDecision,
  type CommitmentItem,
  type CommitmentMode,
  type Commitments as CommitmentsList,
  type SummaryError,
  SUMMARY_LIMITS,
} from "@/lib/agenda/summaries";
import {
  DEFAULT_REMINDER,
  REMINDER_CHOICES,
  bannerRefs,
  buildAccept,
  cardView,
  commitmentsErrorKey,
  commitmentsPhase,
  decideErrorKey,
  decideFeedback,
  defaultOwnerChoice,
  defaultSchedule,
  editFromSheet,
  editedTitle,
  footerOf,
  hasOpenEdits,
  headerRefs,
  initialSelection,
  keptUntil,
  needsReminderDefault,
  originText,
  ownerChoiceKinds,
  reconcileSelection,
  reminderChoiceRef,
  reminderGroupRef,
  reminderSlot,
  selectAllAnchors,
  validateEdit,
  type Edit,
  type OwnerChoice,
  type ReminderDefault,
  type Schedule,
} from "@/lib/agenda/summariesModel";
import { useSt } from "@/lib/agenda/summariesI18n";
import { RadioRow } from "../form";
import { TaskEditor } from "../TaskDialogs";
import { Button, Dialog, Spinner, inputClass, useToast } from "../ui";
import { DeleteSummary } from "./InboxPanel";
import { Banner, Card, CardTitle, Confirm, ErrorBlock, HelpDialog, Muted, useReminderLabel, useSummaryFormat } from "./shared";

const POLL_MS = 4_000;
const POLL_MAX = 30;
const noticeKey = (uid: string) => `mg-summaries-ai-notice:${uid}`;

export function CommitmentsPage({ summaryId, onBack, onDeleted }: { summaryId: string; onBack: () => void; onDeleted: () => void }) {
  const t = useSt();
  const a = useA();
  const toast = useToast();
  const href = useHref();
  const f = useSummaryFormat();
  const s = useAgenda();
  const sum = useSummaries();
  const available = summariesAvailable(sum.status);
  const detail = sum.details[summaryId] ?? null;
  const detailError = sum.detailErrors[summaryId] ?? null;
  const entry = sum.commitments[summaryId] ?? null;
  const c = entry?.commitments ?? null;
  const readOnly = entry?.state === "stale";
  const uid = s.user?.uid ?? "";

  const [loaded, setLoaded] = useState<"loading" | "done" | "error">("loading");
  const [error, setError] = useState<SummaryError | null>(null);
  const [preparing, setPreparing] = useState<CommitmentMode | null>(null);
  const [notice, setNotice] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [choice, setChoice] = useState<ReminderDefault>(DEFAULT_REMINDER);
  const [editing, setEditing] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [showDropped, setShowDropped] = useState(false);
  const [slow, setSlow] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [help, setHelp] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [openTask, setOpenTask] = useState<string | null>(null);

  useEffect(() => {
    if (!sum.details[summaryId]) loadSummary(summaryId).catch(() => {});
    getCommitments(summaryId)
      .then(() => setLoaded("done"))
      .catch((e: SummaryError) => {
        setError(e);
        setLoaded("error");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summaryId]);

  // another device (or this one) is preparing them: ask again every few seconds, for two minutes at most
  const polls = useRef(0);
  const state = entry?.state;
  useEffect(() => {
    if (state !== "preparing" || preparing) return;
    polls.current = 0;
    const id = window.setInterval(() => {
      polls.current += 1;
      if (polls.current === 1) setSlow(false);
      if (polls.current > POLL_MAX) {
        window.clearInterval(id);
        setSlow(true);
        return;
      }
      getCommitments(summaryId).catch(() => {});
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [state, preparing, summaryId]);

  // a new list starts with the server's pre-selection; a changed one keeps what is still open
  const listKey = c?.key ?? "";
  const lastKey = useRef("");
  useEffect(() => {
    if (!c) return;
    if (lastKey.current !== c.key) {
      lastKey.current = c.key;
      setSelection(initialSelection(c, readOnly));
      setEdits({});
    } else setSelection((sel) => reconcileSelection(sel, c, readOnly));
  }, [listKey, c, readOnly]);

  const prepare = async (mode: CommitmentMode, confirmed = false) => {
    if (mode === "ai" && !confirmed) {
      let seen = false;
      try {
        seen = localStorage.getItem(noticeKey(uid)) === "1";
      } catch {}
      if (!seen) return setNotice(true);
    }
    setPreparing(mode);
    setError(null);
    try {
      await prepareCommitments(summaryId, mode);
      setLoaded("done");
    } catch (e) {
      const err = e as SummaryError;
      setError(err);
      if (err.reason !== "quota_exceeded") toast(t(commitmentsErrorKey(err)), { tone: "error" });
    } finally {
      setPreparing(null);
    }
  };

  const decide = async (decisions: CommitmentDecision[], key: string, drafts: Record<string, NonNullable<Extract<CommitmentDecision, { decision: "accept" }>["draft"]>> = {}) => {
    if (!c) return;
    setDeciding(key);
    try {
      const answer = await decideCommitments(summaryId, c.key, decisions, f.zone, f.lang);
      const fb = decideFeedback(answer.results, drafts);
      if (fb.messages.length) toast(fb.messages.map((m) => t(m)).join(" "));
      const done = new Set(answer.results.filter((r) => r.outcome === "added" || r.outcome === "already_added").map((r) => r.anchorId));
      if (done.size) setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !done.has(k))));
    } catch (e) {
      const err = e as SummaryError;
      toast(err.reason === "stale" ? t("commitments.result.stale") : t(decideErrorKey(err)), { tone: "error" });
    } finally {
      setDeciding(null);
    }
  };

  const accept = (anchors: string[], key: string) => {
    if (!c) return;
    const plan = buildAccept({ items: c.items, anchors, edits, choice, now: new Date(), deviceZone: f.zone });
    if (!plan.ok) {
      if (plan.reason === "pastPick") toast(t("commitments.reminder.pastPick"), { tone: "error" });
      else if (plan.reason === "invalid") toast(t("commitments.errors.invalid_request"), { tone: "error" });
      return;
    }
    void decide(plan.decisions, key, plan.drafts);
  };

  const back = () => (hasOpenEdits(c, edits) ? setLeaving(true) : onBack());

  const phase = commitmentsPhase({
    available,
    state: entry ? entry.state : loaded === "error" ? "error" : "loading",
    hasData: !!c,
    error,
    preparingSelf: !!preparing,
    summaryStatus: detail?.status ?? null,
    summaryGone: detailError?.reason === "not_found",
  });

  const header = (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" className="-ml-3" onClick={back} data-commitments-back>
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {a.common.back}
      </Button>
    </div>
  );

  const startButtons = (
    <div className="mt-4 flex flex-wrap gap-2">
      <Button variant="primary" onClick={() => prepare("ai")} data-prepare-ai>
        {t("commitments.start.ai")}
      </Button>
      <Button onClick={() => prepare("as_written")} data-prepare-as-written>
        {t("commitments.start.asWritten")}
      </Button>
    </div>
  );

  let body: ReactNode;
  switch (phase) {
    case "loading":
      body = <Spinner label={t("commitments.loading.get")} />;
      break;
    case "unavailable":
      body = (
        <Card>
          <p className="font-semibold">{t("common.unavailable.title")}</p>
          <Muted className="mt-1">{t("common.unavailable.body")}</Muted>
        </Card>
      );
      break;
    case "gone":
      body = <ErrorBlock error={null} textKey="commitments.errors.not_found" />;
      break;
    case "notFiled":
      body = <ErrorBlock error={null} textKey="commitments.errors.notFiled" />;
      break;
    case "error":
      body = (
        <ErrorBlock
          error={error}
          textKey={error ? commitmentsErrorKey(error) : undefined}
          onRetry={() => {
            setLoaded("loading");
            setError(null);
            getCommitments(summaryId)
              .then(() => setLoaded("done"))
              .catch((e: SummaryError) => {
                setError(e);
                setLoaded("error");
              });
          }}
        />
      );
      break;
    case "preparingSelf":
      body = <Spinner label={t(preparing === "ai" ? "commitments.loading.ai" : "commitments.loading.asWritten")} />;
      break;
    case "none":
      body = (
        <Card data-commitments-start>
          <CardTitle>{t("commitments.start.title")}</CardTitle>
          <Muted>{t("commitments.start.body")}</Muted>
          {startButtons}
          <Muted className="mt-2 text-white/45!">{t("commitments.start.costs")}</Muted>
        </Card>
      );
      break;
    case "preparing":
      body = (
        <Card data-commitments-preparing>
          <CardTitle>{t("commitments.preparing.title")}</CardTitle>
          <Muted>{t(slow ? "commitments.preparing.slow" : "commitments.preparing.body")}</Muted>
          {slow && (
            <Button className="mt-3" onClick={() => getCommitments(summaryId).catch(() => {})}>
              {t("commitments.errors.retry")}
            </Button>
          )}
        </Card>
      );
      break;
    case "quota":
      body = (
        <Card data-commitments-quota>
          <CardTitle>{t("commitments.quota.title")}</CardTitle>
          <Muted>{t("commitments.quota.body")}</Muted>
          {(error?.usage ?? entry?.usage)?.resetsAt && <Muted className="mt-1">{t("commitments.quota.resets", { time: f.when((error?.usage ?? entry?.usage)?.resetsAt) })}</Muted>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => prepare("as_written")}>
              {t("commitments.quota.asWritten")}
            </Button>
            <a href={href("/app/account")} className="inline-flex h-10 items-center rounded-lg border border-white/12 px-4 text-[0.88rem] font-medium text-white/85 hover:border-white/25">
              {t("commitments.quota.plans")}
            </a>
          </div>
        </Card>
      );
      break;
    case "staleNoList":
      body = (
        <Card>
          <CardTitle>{t("commitments.stale.title")}</CardTitle>
          <Muted>{t("commitments.stale.body")}</Muted>
          <Muted className="mt-1">{t("commitments.stale.free")}</Muted>
          <Button variant="primary" className="mt-3" onClick={() => prepare("as_written")}>
            {t("commitments.stale.action")}
          </Button>
        </Card>
      );
      break;
    case "empty":
      body = c && (
        <Card data-commitments-empty>
          <CardTitle>{t("commitments.empty.title")}</CardTitle>
          <Muted>{t(c.mode === "ai" ? "commitments.empty.ai" : "commitments.empty.asWritten")}</Muted>
          <Button className="mt-3" onClick={() => prepare(c.mode === "ai" ? "as_written" : "ai")}>
            {t(c.mode === "ai" ? "commitments.empty.tryAsWritten" : "commitments.empty.tryAi")}
          </Button>
        </Card>
      );
      break;
    case "list":
      body = c && (
        <List
          c={c}
          readOnly={readOnly}
          selection={selection}
          setSelection={setSelection}
          edits={edits}
          choice={choice}
          setChoice={setChoice}
          deciding={deciding}
          showDropped={showDropped}
          setShowDropped={setShowDropped}
          onPrepare={prepare}
          onAccept={accept}
          onDecide={decide}
          onEdit={setEditing}
          onOpenTask={setOpenTask}
        />
      );
      break;
  }

  const until = detail ? keptUntil(detail) : null;
  const editingItem = editing && c ? (c.items.find((i) => i.anchorId === editing) ?? null) : null;

  return (
    <div className="mx-auto max-w-[760px] space-y-4 pb-24" data-commitments={phase}>
      {header}
      <h2 className="text-[1.2rem] font-semibold">{t("commitments.title")}</h2>
      {body}

      {until && detail && (detail.status === "matched" || detail.status === "kept") && (
        <Card data-commitments-keep>
          <Muted>{t("commitments.keep.until", { date: f.date(until) })}</Muted>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="ghost" className="-ml-3" onClick={() => setHelp(true)}>
              {t("commitments.keep.rules")}
            </Button>
            <Button variant="ghost" className="text-accent-soft hover:text-accent" onClick={() => setDeleting(true)} data-delete-keep-tasks>
              {t("commitments.keep.deleteKeepTasks")}
            </Button>
          </div>
        </Card>
      )}

      {notice && (
        <Confirm
          title={t("commitments.notice.title")}
          body={t("commitments.notice.body")}
          confirm={t("commitments.notice.continue")}
          cancel={t("commitments.notice.asWritten")}
          onClose={() => setNotice(false)}
          onCancel={() => {
            setNotice(false);
            void prepare("as_written");
          }}
          onConfirm={() => {
            try {
              localStorage.setItem(noticeKey(uid), "1");
            } catch {}
            setNotice(false);
            void prepare("ai", true);
          }}
        />
      )}
      {editingItem && (
        <EditTask
          item={editingItem}
          edit={edits[editingItem.anchorId] ?? null}
          choice={choice}
          onClose={() => setEditing(null)}
          onSave={(edit) => {
            setEdits((e) => {
              const next = { ...e };
              if (edit) next[editingItem.anchorId] = edit;
              else delete next[editingItem.anchorId];
              return next;
            });
            setEditing(null);
          }}
        />
      )}
      {leaving && <Confirm title={t("commitments.leave.title")} body={t("commitments.leave.body")} confirm={t("commitments.leave.leave")} cancel={t("commitments.leave.stay")} danger onClose={() => setLeaving(false)} onConfirm={onBack} />}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
      {deleting && <DeleteSummary summaryId={summaryId} keepTasks onClose={() => setDeleting(false)} onDeleted={onDeleted} />}
      {openTask && <TaskEditor draft={{ id: openTask }} onClose={() => setOpenTask(null)} />}
    </div>
  );
}

type Draft = NonNullable<Extract<CommitmentDecision, { decision: "accept" }>["draft"]>;

function List(p: {
  c: CommitmentsList;
  readOnly: boolean;
  selection: string[];
  setSelection: (v: string[]) => void;
  edits: Record<string, Edit>;
  choice: ReminderDefault;
  setChoice: (v: ReminderDefault) => void;
  deciding: string | null;
  showDropped: boolean;
  setShowDropped: (v: boolean) => void;
  onPrepare: (mode: CommitmentMode) => void;
  onAccept: (anchors: string[], key: string) => void;
  onDecide: (decisions: CommitmentDecision[], key: string, drafts?: Record<string, Draft>) => void;
  onEdit: (anchorId: string) => void;
  onOpenTask: (taskId: string) => void;
}) {
  const t = useSt();
  const f = useSummaryFormat();
  const { c, readOnly, selection, choice } = p;
  const origin = originText(c, f.day);
  const footer = readOnly ? null : footerOf(c, selection);
  const group = readOnly ? null : reminderGroupRef(c, selection, p.edits, choice, f.labels);
  const shown = c.items.filter((i) => i.status !== "dropped");
  const dropped = c.items.filter((i) => i.status === "dropped");
  const chosen = new Set(selection);

  return (
    <>
      <Card data-commitments-list={c.mode}>
        <p className="text-[0.86rem] text-white/80">{t(origin.source)}</p>
        {origin.notes.map((n) => (
          <p key={n.key} className="mt-0.5 text-[0.78rem] text-white/50">
            {t(n)}
          </p>
        ))}
        <p className="mt-3 text-[0.8rem] text-white/60">{headerRefs(c).map((r) => t(r)).join(" · ")}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[0.74rem] font-medium text-white/70">{t(`commitments.mode.${c.mode}`)}</span>
          <Button variant="ghost" className="h-8" onClick={() => p.onPrepare(c.mode === "ai" ? "as_written" : "ai")} data-switch-mode>
            {t(c.mode === "ai" ? "commitments.mode.switchToAsWritten" : "commitments.mode.switchToAi")}
          </Button>
          <span className="text-[0.74rem] text-white/45">{t(c.mode === "ai" ? "commitments.mode.asWrittenFree" : "commitments.mode.aiCost")}</span>
        </div>
      </Card>

      {bannerRefs(c).map((r) => (
        <Banner key={r.key} tone="warn">
          {t(r)}
        </Banner>
      ))}
      {readOnly && (
        <Banner tone="warn">
          <p>{t("commitments.stale.readOnly")}</p>
          <Button className="mt-2" onClick={() => p.onPrepare(c.mode)} data-prepare-again>
            {t("commitments.stale.action")}
          </Button>
        </Banner>
      )}

      {!readOnly && needsReminderDefault(c) && <ReminderChooser choice={choice} setChoice={p.setChoice} />}
      {group && (
        <p className="px-1 text-[0.8rem] text-white/60">
          {t(group)} <span className="text-white/45">{t("commitments.reminder.groupHint")}</span>
        </p>
      )}

      <ul className="space-y-3">
        {shown.map((item) => (
          <ItemCard
            key={item.anchorId}
            item={item}
            edit={p.edits[item.anchorId]}
            choice={choice}
            readOnly={readOnly}
            selected={chosen.has(item.anchorId)}
            busy={p.deciding === item.anchorId}
            disabled={!!p.deciding}
            onSelect={(on) => p.setSelection(on ? [...selection, item.anchorId] : selection.filter((x) => x !== item.anchorId))}
            onEdit={() => p.onEdit(item.anchorId)}
            onDrop={() => p.onDecide([{ anchorId: item.anchorId, decision: "drop" }], item.anchorId)}
            onUndo={() => p.onDecide([{ anchorId: item.anchorId, decision: "remove" }], item.anchorId)}
            onAddAgain={() => p.onAccept([item.anchorId], item.anchorId)}
            onOpenTask={p.onOpenTask}
          />
        ))}
      </ul>

      {dropped.length > 0 && (
        <section>
          <Button variant="ghost" className="-ml-3" aria-expanded={p.showDropped} onClick={() => p.setShowDropped(!p.showDropped)} data-dropped-toggle>
            {t("commitments.dropped.title", { count: dropped.length })} · {t(p.showDropped ? "commitments.dropped.hide" : "commitments.dropped.show")}
          </Button>
          {p.showDropped && (
            <ul className="mt-2 space-y-2">
              {dropped.map((item) => (
                <li key={item.anchorId} className="flex items-center gap-3 rounded-xl border border-white/[0.08] px-3.5 py-2.5" data-dropped={item.anchorId}>
                  <span className="min-w-0 flex-1 text-[0.88rem] text-white/55 line-through">{item.title}</span>
                  {!readOnly && (
                    <Button variant="ghost" className="h-8" busy={p.deciding === item.anchorId} disabled={!!p.deciding} onClick={() => p.onDecide([{ anchorId: item.anchorId, decision: "restore" }], item.anchorId)}>
                      {t("commitments.card.restore")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {footer && (
        <div className="sticky bottom-20 z-20 lg:bottom-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-bar/95 px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl" data-commitments-footer>
            <Button variant="task" disabled={!footer.enabled} busy={p.deciding === "accept"} onClick={() => p.onAccept(selection, "accept")} data-accept>
              <ClipboardCheck className="h-4 w-4" aria-hidden />
              {t(footer.label)}
            </Button>
            {footer.showSelectAll && (
              <Button variant="ghost" onClick={() => p.setSelection(selectAllAnchors(c))} data-select-all>
                {t("commitments.footer.selectAll")}
              </Button>
            )}
            {footer.showClear && (
              <Button variant="ghost" onClick={() => p.setSelection([])} data-clear-selection>
                {t("commitments.footer.clearSelection")}
              </Button>
            )}
            {footer.hint && <span className="text-[0.8rem] text-white/50">{t(footer.hint)}</span>}
          </div>
        </div>
      )}
    </>
  );
}

function ReminderChooser({ choice, setChoice }: { choice: ReminderDefault; setChoice: (v: ReminderDefault) => void }) {
  const t = useSt();
  const f = useSummaryFormat();
  const kinds = ["tomorrow", "dayAfter", "nextMonday", "picked", "none"] as const;
  const picked = choice.kind === "picked" ? choice : null;
  return (
    <Card data-reminder-default={choice.kind}>
      <p className="text-[0.9rem] font-medium">{t("commitments.reminder.title")}</p>
      <p className="mt-0.5 text-[0.78rem] text-white/50">{t("commitments.reminder.yourChoice")}</p>
      <div role="radiogroup" aria-label={t("commitments.reminder.title")} className="mt-3 flex flex-wrap gap-2">
        {kinds.map((k) => {
          const on = choice.kind === k;
          const label = k === "picked" ? (picked ? t(reminderChoiceRef(picked, f.labels)) : t("commitments.reminder.choice.pick")) : t(reminderChoiceRef({ kind: k } as ReminderDefault, f.labels));
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                if (k !== "picked") return setChoice({ kind: k } as ReminderDefault);
                if (picked) return;
                const slot = reminderSlot({ kind: "tomorrow" }, new Date(), f.zone);
                setChoice({ kind: "picked", date: slot?.date ?? "", time: slot?.time ?? "09:00" });
              }}
              className={`inline-flex min-h-8 items-center rounded-lg border px-3 py-1 text-[0.82rem] transition-colors ${on ? "border-transparent bg-white/[0.13] text-white" : "border-white/15 text-white/75 hover:border-white/30 hover:text-white"}`}
            >
              {label}
            </button>
          );
        })}
      </div>
      {picked && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input type="date" value={picked.date} onChange={(e) => e.target.value && setChoice({ ...picked, date: e.target.value })} aria-label={t("commitments.edit.pickDate")} className={`${inputClass} w-auto!`} />
          <input type="time" value={picked.time} onChange={(e) => e.target.value && setChoice({ ...picked, time: e.target.value })} aria-label={t("commitments.edit.pickTime")} className={`${inputClass} w-auto!`} />
        </div>
      )}
    </Card>
  );
}

function ItemCard(p: {
  item: CommitmentItem;
  edit: Edit | undefined;
  choice: ReminderDefault;
  readOnly: boolean;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onSelect: (on: boolean) => void;
  onEdit: () => void;
  onDrop: () => void;
  onUndo: () => void;
  onAddAgain: () => void;
  onOpenTask: (taskId: string) => void;
}) {
  const t = useSt();
  const f = useSummaryFormat();
  const s = useAgenda();
  const v = cardView({ item: p.item, edit: p.edit, choice: p.choice, now: new Date(), deviceZone: f.zone, labels: f.labels });
  const open = v.status === "open";
  const taskHere = p.item.taskId ? s.tasks.some((x) => x.id === p.item.taskId) : false;
  return (
    <li className={`surface rounded-2xl p-4 ${open && p.selected ? "border-[#1fa37a]/45!" : ""}`} data-commitment={p.item.anchorId} data-commitment-status={v.status}>
      <div className="flex items-start gap-3">
        {open && !p.readOnly && (
          <input
            type="checkbox"
            checked={p.selected}
            onChange={(e) => p.onSelect(e.target.checked)}
            aria-label={v.title}
            className="mt-1 h-4 w-4 shrink-0 accent-[#1fa37a]"
            data-commitment-select
          />
        )}
        <div className="min-w-0 flex-1">
          <p className={`text-[0.95rem] leading-snug font-medium break-words ${v.status === "removed" ? "text-white/55" : ""}`}>{v.title}</p>
          <p className="mt-1.5 text-[0.78rem] text-white/45">{t("commitments.card.fromSummary")}</p>
          <blockquote className="mt-0.5 border-l-2 border-white/15 pl-2.5 text-[0.84rem] leading-relaxed break-words text-white/70 italic">{v.quote}</blockquote>
          {v.section && <p className="mt-1 text-[0.76rem] text-white/45">{t(v.section)}</p>}
          {open && (
            <div className="mt-2 space-y-0.5 text-[0.8rem] text-white/65">
              <p>{t(v.owner)}</p>
              {v.ownerNote && <p className="text-white/50">{t(v.ownerNote)}</p>}
              {v.due.map((r, i) => (
                <p key={`${r.key}${i}`}>{t(r)}</p>
              ))}
            </div>
          )}
          {v.chips.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {v.chips.map((chip) => (
                <span key={chip.label.key} className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.72rem] font-medium ${chip.warning ? "bg-warm/15 text-warm" : "bg-white/[0.07] text-white/65"}`}>
                  {chip.warning && <TriangleAlert className="h-3 w-3" aria-hidden />}
                  {t(chip.label)}
                </span>
              ))}
            </div>
          )}
          {v.reason && <p className="mt-1.5 text-[0.78rem] text-white/55">{t(v.reason)}</p>}
          {v.edited && <p className="mt-1 text-[0.74rem] text-[#7c6cf0]">{t("commitments.card.edited")}</p>}
          {open && p.readOnly && <p className="mt-1 text-[0.76rem] text-white/45">{t("commitments.card.readOnly")}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {open && !p.readOnly && (
              <>
                <Button className="h-8" disabled={p.disabled} onClick={p.onEdit} data-commitment-edit>
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  {t("commitments.card.edit")}
                </Button>
                <Button variant="ghost" className="h-8" busy={p.busy} disabled={p.disabled} onClick={p.onDrop} data-commitment-drop>
                  {t("commitments.card.drop")}
                </Button>
              </>
            )}
            {v.status === "accepted" && (
              <>
                <span className="inline-flex items-center gap-1 text-[0.8rem] font-medium text-[color:color-mix(in_srgb,#1fa37a_65%,var(--color-white))]" data-in-tasks>
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden />
                  {t("commitments.card.inTasks")}
                </span>
                {v.via && <span className="text-[0.74rem] text-white/45">{t(v.via)}</span>}
                {taskHere && p.item.taskId && (
                  <Button variant="ghost" className="h-8" onClick={() => p.onOpenTask(p.item.taskId as string)}>
                    {t("commitments.card.openTask")}
                  </Button>
                )}
                {!p.readOnly && (
                  <Button variant="ghost" className="h-8" busy={p.busy} disabled={p.disabled} onClick={p.onUndo} data-commitment-undo>
                    <Undo2 className="h-3.5 w-3.5" aria-hidden />
                    {t("commitments.card.undo")}
                  </Button>
                )}
              </>
            )}
            {v.status === "removed" && (
              <>
                <span className="text-[0.8rem] text-white/55">{t("commitments.card.removedFromTasks")}</span>
                {!p.readOnly && (
                  <Button className="h-8" busy={p.busy} disabled={p.disabled} onClick={p.onAddAgain} data-commitment-add-again>
                    {t("commitments.card.addAgain")}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

function EditTask({ item, edit, choice, onClose, onSave }: { item: CommitmentItem; edit: Edit | null; choice: ReminderDefault; onClose: () => void; onSave: (edit: Edit | null) => void }) {
  const t = useSt();
  const f = useSummaryFormat();
  const reminderLabel = useReminderLabel();
  const startOwner = edit?.owner ?? defaultOwnerChoice(item.owner);
  const startSchedule = useMemo(() => edit?.schedule ?? defaultSchedule(item.due, choice, new Date(), f.zone), [edit, item.due, choice, f.zone]);
  const [title, setTitle] = useState(() => editedTitle(item, edit));
  const [owner, setOwner] = useState<OwnerChoice>(startOwner);
  const [otherName, setOtherName] = useState(startOwner.kind === "other" ? startOwner.name : "");
  const [schedule, setSchedule] = useState<Schedule>(startSchedule);
  const [touched, setTouched] = useState(false);
  const [tried, setTried] = useState(false);
  const [discard, setDiscard] = useState(false);
  const ownerNow: OwnerChoice = owner.kind === "other" ? { kind: "other", name: otherName } : owner;
  const errors = validateEdit({ title, owner: ownerNow, schedule });
  const dirty = title !== editedTitle(item, edit) || JSON.stringify(ownerNow) !== JSON.stringify(startOwner) || touched;

  const autoTitle = (o: OwnerChoice) => editedTitle(item, { owner: o });
  const pickOwner = (o: OwnerChoice) => {
    if (title === autoTitle(ownerNow)) setTitle(autoTitle(o));
    setOwner(o);
  };
  const change = (next: Partial<Schedule>) => {
    setTouched(true);
    setSchedule((cur) => ({ ...cur, ...next }));
  };
  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    onSave(editFromSheet({ suggestion: item, previous: edit, title, owner: ownerNow, schedule, scheduleTouched: touched }));
  };
  const close = () => (dirty ? setDiscard(true) : onClose());
  const ownerLabel = (k: OwnerChoice["kind"]) => (k === "you" ? t("commitments.edit.ownerYou") : k === "named" ? t("commitments.edit.ownerNamed", { name: item.owner?.name ?? "" }) : k === "other" ? t("commitments.edit.ownerOther") : t("commitments.edit.ownerNobody"));

  return (
    <Dialog
      title={t("commitments.edit.title")}
      onClose={close}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t("commitments.edit.cancel")}
          </Button>
          <Button variant="primary" onClick={save} data-edit-save>
            {t("commitments.edit.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-5" data-commitment-editor>
        <div>
          <label className="mb-1.5 block text-[0.8rem] font-medium text-white/65" htmlFor="commitment-title">
            {t("commitments.edit.titleLabel")}
          </label>
          <textarea id="commitment-title" value={title} onChange={(e) => setTitle(e.target.value)} rows={2} maxLength={SUMMARY_LIMITS.maxTitleChars + 20} className={`${inputClass} h-auto! py-2`} aria-invalid={tried && errors.title ? true : undefined} />
          {tried && errors.title && (
            <p role="alert" className="mt-1.5 text-[0.78rem] text-accent-soft">
              {t(`commitments.edit.${errors.title}`, { max: SUMMARY_LIMITS.maxTitleChars })}
            </p>
          )}
        </div>
        <div>
          <p className="mb-1.5 text-[0.8rem] font-medium text-white/65">{t("commitments.edit.owner")}</p>
          <div role="radiogroup" aria-label={t("commitments.edit.owner")} className="space-y-1">
            {ownerChoiceKinds(item.owner).map((k) => (
              <RadioRow key={k} on={owner.kind === k} onClick={() => pickOwner(k === "other" ? { kind: "other", name: otherName } : ({ kind: k } as OwnerChoice))} title={ownerLabel(k)} description="" />
            ))}
          </div>
          {owner.kind === "other" && (
            <input value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder={t("commitments.edit.ownerOtherLabel")} aria-label={t("commitments.edit.ownerOtherLabel")} maxLength={SUMMARY_LIMITS.maxOwnerChars} className={`${inputClass} mt-2`} />
          )}
          {tried && errors.owner && (
            <p role="alert" className="mt-1.5 text-[0.78rem] text-accent-soft">
              {t(`commitments.edit.${errors.owner}`)}
            </p>
          )}
          <p className="mt-1.5 text-[0.76rem] text-white/45">{t("commitments.edit.ownerHint")}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[0.8rem] font-medium text-white/65" htmlFor="commitment-date">
              {t("commitments.edit.due")}
            </label>
            <input id="commitment-date" type="date" value={schedule.dueDate ?? ""} onChange={(e) => change({ dueDate: e.target.value || null })} className={inputClass} />
            {schedule.dueDate && (
              <button type="button" className="mt-1 text-[0.76rem] text-white/55 hover:text-white" onClick={() => change({ dueDate: null, dueTime: null, reminderMinutesBefore: null })}>
                {t("commitments.edit.clearDate")}
              </button>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-[0.8rem] font-medium text-white/65" htmlFor="commitment-time">
              {t("commitments.edit.dueTime")}
            </label>
            <input id="commitment-time" type="time" value={schedule.dueTime ?? ""} disabled={!schedule.dueDate} onChange={(e) => change({ dueTime: e.target.value || null })} className={inputClass} />
            {schedule.dueTime && (
              <button type="button" className="mt-1 text-[0.76rem] text-white/55 hover:text-white" onClick={() => change({ dueTime: null, reminderMinutesBefore: null })}>
                {t("commitments.edit.clearTime")}
              </button>
            )}
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-[0.8rem] font-medium text-white/65" htmlFor="commitment-reminder">
            {t("commitments.edit.reminder")}
          </label>
          <select
            id="commitment-reminder"
            value={schedule.reminderMinutesBefore === null ? "" : String(schedule.reminderMinutesBefore)}
            disabled={!schedule.dueTime}
            onChange={(e) => change({ reminderMinutesBefore: e.target.value === "" ? null : Number(e.target.value) })}
            className={inputClass}
          >
            {[...new Set([...REMINDER_CHOICES, schedule.reminderMinutesBefore])].map((m) => (
              <option key={String(m)} value={m === null ? "" : String(m)}>
                {reminderLabel(m)}
              </option>
            ))}
          </select>
          {tried && errors.schedule && (
            <p role="alert" className="mt-1.5 text-[0.78rem] text-accent-soft">
              {t(`commitments.edit.${errors.schedule}`)}
            </p>
          )}
        </div>
      </div>
      {discard && (
        <Confirm
          title={t("commitments.edit.discardTitle")}
          body={t("commitments.edit.discardBody")}
          confirm={t("commitments.edit.discard")}
          cancel={t("commitments.edit.keepEditing")}
          danger
          onClose={() => setDiscard(false)}
          onConfirm={() => {
            setDiscard(false);
            onClose();
          }}
        />
      )}
    </Dialog>
  );
}
