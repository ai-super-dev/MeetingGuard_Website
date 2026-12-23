"use client";

import Link from "next/link";
import { CalendarArrowDown, CalendarCheck, CalendarMinus, CalendarPlus, CalendarRange, CircleCheck, CircleX, ListChecks, NotebookPen, Pencil, Share2, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";
import type { AiAction, AiActionType } from "@/lib/agenda/ai/contract";
import { isMutatingAction } from "@/lib/agenda/ai/contract";
import { downloadIcs } from "@/lib/agenda/ai/ics";
import {
  computeUpdateDiff,
  deleteWarningKey,
  describeBulk,
  describeChangeRows,
  describeDraft,
  describeMeeting,
  describeNoteDraft,
  describeResult,
  describeScopeRow,
  describeShare,
  describeTaskChangeRows,
  describeTaskDraft,
  describeWarnings,
  formatWhen,
  isDestructiveAction,
  occurrenceForListRow,
  type AssistantFormatter,
  type DetailRow,
  type DiffRow,
} from "@/lib/agenda/ai/presentation";
import type { ProposedActionState } from "@/lib/agenda/ai/types";
import { dayKey } from "@/lib/agenda/time";
import type { Meeting, Note, Task } from "@/lib/agenda/types";
import { Button } from "../ui";

const ICONS: Record<AiActionType, LucideIcon> = {
  create_meeting: CalendarPlus,
  update_meeting: Pencil,
  delete_meeting: CalendarMinus,
  share_meeting: Share2,
  bulk_update: CalendarRange,
  list: CalendarCheck,
  create_task: CircleCheck,
  update_task: CircleCheck,
  delete_task: CircleX,
  list_tasks: ListChecks,
  create_note: NotebookPen,
  list_notes: NotebookPen,
};

/** The records the cards show (live from the store). */
export type ChatRecords = { meetings: Meeting[]; tasks: Task[]; notes: Note[] };

const STATUS_TONE: Record<ProposedActionState["status"], string> = {
  proposed: "border-warm/35 bg-warm/[0.08] text-warm",
  executing: "border-white/15 bg-white/[0.05] text-white/70",
  done: "border-[#1fa37a]/35 bg-[#1fa37a]/[0.1] text-[color:color-mix(in_srgb,#1fa37a_62%,var(--color-white))]",
  failed: "border-accent/35 bg-accent/[0.1] text-accent-soft",
  rejected: "border-white/10 bg-white/[0.03] text-white/45",
};

function Rows({ rows }: { rows: DetailRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="mt-3 grid grid-cols-[minmax(84px,auto)_1fr] gap-x-4 gap-y-1.5 text-[0.86rem]">
      {rows.map((row, i) => (
        <div key={`${row.field}-${i}`} className="contents">
          <dt className="text-white/50">{row.label}</dt>
          <dd className="min-w-0 break-words whitespace-pre-wrap text-white/90">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Diff({ rows, fmt }: { rows: DiffRow[]; fmt: AssistantFormatter }) {
  if (rows.length === 0) return <p className="mt-3 text-[0.86rem] text-white/55">{fmt.t("ai:confirm.noChanges")}</p>;
  return (
    <dl className="mt-3 space-y-2.5 text-[0.86rem]">
      {rows.map((row, i) => (
        <div key={`${row.field}-${i}`}>
          <dt className="text-white/50">{row.label}</dt>
          <dd className="mt-0.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            <span className="text-white/40">{fmt.t("ai:web.before")}</span>
            <span className="min-w-0 break-words whitespace-pre-wrap text-white/55 line-through decoration-white/30">{row.before}</span>
            <span className="text-white/40">{fmt.t("ai:web.after")}</span>
            <span className="min-w-0 break-words whitespace-pre-wrap text-white">{row.after}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The calendar's day view with the meeting open (the follow-up link uses the same address). */
function meetingHref(m: Meeting, startAt: string = m.startAt, zone: string = m.timezone) {
  const day = dayKey(new Date(startAt), zone);
  const key = m.recurrence ? `&key=${dayKey(new Date(startAt), m.timezone)}` : "";
  return `/app/calendar/?view=day&date=${day}&open=${encodeURIComponent(m.id)}${key}`;
}

function MeetingLines({ meetings, fmt, href, empty }: { meetings: Meeting[]; fmt: AssistantFormatter; href: (path: string) => string; empty: string }) {
  if (meetings.length === 0) return <p className="mt-2 text-[0.86rem] text-white/55">{empty}</p>;
  return (
    <ul className="mt-2 divide-y divide-white/[0.06]">
      {meetings.map((m) => {
        const when = occurrenceForListRow(m);
        return (
          <li key={m.id} className="py-2">
            <Link href={href(meetingHref(m, when.startAt, fmt.timeZone))} className="group block rounded-md focus-visible:outline-2 focus-visible:outline-white/60">
              <span className="block text-[0.9rem] font-medium text-white group-hover:underline">{m.title}</span>
              <span className="block text-[0.82rem] text-white/55">{formatWhen(fmt, when)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function TaskLines({ tasks, fmt, empty }: { tasks: Task[]; fmt: AssistantFormatter; empty: string }) {
  if (tasks.length === 0) return <p className="mt-2 text-[0.86rem] text-white/55">{empty}</p>;
  return (
    <ul className="mt-2 divide-y divide-white/[0.06]">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-baseline gap-2 py-2 text-[0.9rem]">
          <span className={t.status === "done" ? "text-white/45 line-through" : "text-white"}>{t.title}</span>
          {t.dueDate && <span className="text-[0.8rem] text-white/50">{fmt.date(t.dueDate)}</span>}
        </li>
      ))}
    </ul>
  );
}

function NoteLines({ notes, href, empty }: { notes: Note[]; href: (path: string) => string; empty: string }) {
  if (notes.length === 0) return <p className="mt-2 text-[0.86rem] text-white/55">{empty}</p>;
  return (
    <ul className="mt-2 divide-y divide-white/[0.06]">
      {notes.map((n) => (
        <li key={n.id} className="py-2">
          <Link href={href(`/app/notes/?note=${encodeURIComponent(n.id)}`)} className="text-[0.9rem] text-white hover:underline">
            {n.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** What the confirm button says for this action (as on the phone's card). */
function confirmLabel(fmt: AssistantFormatter, action: AiAction): string {
  switch (action.type) {
    case "share_meeting":
      return fmt.t(action.channel === "email" ? "ai:confirm.button.share_email" : "ai:confirm.button.share_meeting");
    case "bulk_update":
      return fmt.t("ai:confirm.button.bulk_update", { count: new Set(action.meetingIds).size });
    case "update_task":
      return fmt.t(action.changes.status === "done" && Object.keys(action.changes).length === 1 ? "ai:confirm.button.complete_task" : "ai:confirm.button.update_task");
    case "list":
    case "list_tasks":
    case "list_notes":
      return fmt.t("ai:confirm.confirm");
    default:
      return fmt.t(`ai:confirm.button.${action.type}`);
  }
}

function Body({ state, fmt, href, records }: { state: ProposedActionState; fmt: AssistantFormatter; href: (path: string) => string; records: ChatRecords }) {
  const { action, preview } = state;
  const meeting = preview?.meetings[0] ?? null;
  const done = state.result?.status === "done" ? state.result : null;
  switch (action.type) {
    case "create_meeting":
      return <Rows rows={describeDraft(fmt, action.meeting)} />;
    case "update_meeting": {
      const scope = describeScopeRow(fmt, action, meeting);
      if (!meeting) return <Rows rows={[...describeChangeRows(fmt, action.changes), ...(scope ? [scope] : [])]} />;
      return (
        <>
          <Rows rows={[{ field: "title", label: fmt.t("ai:fields.meeting"), value: meeting.title }, ...(scope ? [scope] : [])]} />
          <Diff rows={computeUpdateDiff(fmt, meeting, action.changes)} fmt={fmt} />
        </>
      );
    }
    case "delete_meeting": {
      const scope = describeScopeRow(fmt, action, meeting);
      const synced = !!meeting && Object.entries(meeting.external).some(([k, v]) => /EventId$/.test(k) && !!v);
      return (
        <>
          {meeting && <Rows rows={[...describeMeeting(fmt, meeting), ...(scope ? [scope] : [])]} />}
          {state.status === "proposed" && <p className="mt-3 text-[0.84rem] text-white/65">{fmt.t(deleteWarningKey(action, meeting, synced))}</p>}
        </>
      );
    }
    case "share_meeting": {
      const share = describeShare(fmt, action);
      const rows: DetailRow[] = [{ field: "conference", label: fmt.t("ai:confirm.channel"), value: share.channel }];
      if (share.recipients.length > 0) rows.push({ field: "participants", label: fmt.t("ai:confirm.recipients", { count: share.recipients.length }), value: share.recipients.join(", ") });
      if (share.message) rows.push({ field: "description", label: fmt.t("ai:confirm.message"), value: share.message });
      return (
        <>
          {meeting && <Rows rows={describeMeeting(fmt, meeting).slice(0, 2)} />}
          <Rows rows={rows} />
          {action.channel === "email" && state.status === "proposed" && <p className="mt-3 text-[0.82rem] text-white/55">{fmt.t("ai:confirm.emailNote")}</p>}
          {meeting && (
            <Button variant="secondary" className="mt-3 h-9!" onClick={() => downloadIcs(meeting)} data-chat-ics>
              <CalendarArrowDown className="h-4 w-4" aria-hidden />
              {fmt.t("ai:web.shareInvite")}
            </Button>
          )}
        </>
      );
    }
    case "bulk_update": {
      const bulk = describeBulk(fmt, action, preview?.meetings ?? []);
      return (
        <>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[0.86rem] text-white/90">
            {bulk.changes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="mt-3 text-[0.8rem] font-medium tracking-wide text-white/50 uppercase">{fmt.t("ai:confirm.affected", { count: bulk.items.length })}</p>
          <ul className="mt-1 divide-y divide-white/[0.06]">
            {bulk.items.map((item) => (
              <li key={item.meetingId} className="py-2 text-[0.86rem]">
                <span className="block font-medium text-white">{item.title}</span>
                {item.after ? (
                  <span className="mt-0.5 grid grid-cols-[auto_1fr] gap-x-3 text-[0.82rem]">
                    <span className="text-white/40">{fmt.t("ai:web.before")}</span>
                    <span className="text-white/55 line-through decoration-white/30">{item.before}</span>
                    <span className="text-white/40">{fmt.t("ai:web.after")}</span>
                    <span className="text-white">{item.after}</span>
                  </span>
                ) : (
                  <span className="block text-[0.82rem] text-white/55">{item.before}</span>
                )}
                {item.skipped && <span className="mt-0.5 block text-[0.8rem] text-warm">{fmt.t("ai:confirm.skippedAllDay")}</span>}
              </li>
            ))}
          </ul>
        </>
      );
    }
    case "list": {
      const ids = done ? done.meetingIds : action.meetingIds;
      const byId = new Map((preview?.meetings ?? []).map((m) => [m.id, m]));
      return <MeetingLines meetings={ids.flatMap((id) => byId.get(id) ?? [])} fmt={fmt} href={href} empty={fmt.t("ai:actions.listEmpty")} />;
    }
    case "create_task":
      return <Rows rows={describeTaskDraft(fmt, action.task, preview?.todoListName ?? null, preview?.gtasksListName ?? null, meeting?.title ?? null)} />;
    case "update_task": {
      const task = preview?.tasks?.[0] ?? null;
      return <Rows rows={[...(task ? [{ field: "title" as const, label: fmt.t("ai:actions.type.list_tasks"), value: task.title }] : []), ...describeTaskChangeRows(fmt, action.changes)]} />;
    }
    case "delete_task": {
      const task = preview?.tasks?.[0] ?? null;
      return (
        <>
          {task && <Rows rows={[{ field: "title", label: fmt.t("ai:fields.title"), value: task.title }]} />}
          {state.status === "proposed" && <p className="mt-3 text-[0.84rem] text-white/65">{fmt.t("ai:confirm.taskDeleteWarning")}</p>}
        </>
      );
    }
    case "list_tasks": {
      const byId = new Map(records.tasks.map((t) => [t.id, t]));
      return <TaskLines tasks={action.taskIds.flatMap((id) => byId.get(id) ?? [])} fmt={fmt} empty={fmt.t("ai:actions.taskListEmpty")} />;
    }
    case "create_note":
      return <Rows rows={describeNoteDraft(fmt, action.note, meeting?.title ?? null)} />;
    case "list_notes": {
      const byId = new Map(records.notes.map((n) => [n.id, n]));
      return <NoteLines notes={action.noteIds.flatMap((id) => byId.get(id) ?? [])} href={href} empty={fmt.t("ai:actions.noteListEmpty")} />;
    }
  }
}

/**
 * One proposal of the chat, as on the phone: what will change, the warnings,
 * and Confirm or Dismiss. Nothing is saved before Confirm (a note is saved at
 * once and offers Undo). Lists only show what was found.
 */
export function ActionCard({
  state,
  fmt,
  href,
  records,
  onConfirm,
  onReject,
  onUndo,
}: {
  state: ProposedActionState;
  fmt: AssistantFormatter;
  href: (path: string) => string;
  records: ChatRecords;
  onConfirm: () => void;
  onReject: () => void;
  onUndo: () => void;
}) {
  const { action, preview, status } = state;
  const Icon = ICONS[action.type];
  const isList = !isMutatingAction(action);
  const warnings = preview && status === "proposed" ? describeWarnings(fmt, preview) : [];
  const feedback = state.result && !isList ? describeResult(fmt, state.result) : null;
  const done = state.result?.status === "done" ? state.result : null;
  const noteId = action.type === "create_note" && done && !done.noteUndone ? done.noteIds?.[0] : undefined;
  const firstMeetingId = done && (action.type === "create_meeting" || action.type === "update_meeting") ? done.meetingIds[done.meetingIds.length - 1] : undefined;
  const openMeeting = firstMeetingId ? records.meetings.find((m) => m.id === firstMeetingId) : undefined;

  return (
    <article className="rounded-xl border border-white/[0.09] bg-white/[0.035] p-3.5 sm:p-4" aria-label={fmt.t(`ai:actions.type.${action.type}`)} data-chat-card={action.type} data-status={status}>
      <header className="flex items-start gap-2.5">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${isDestructiveAction(action) ? "bg-accent/15 text-accent-soft" : "bg-[#7c6cf0]/15 text-[color:color-mix(in_srgb,#7c6cf0_70%,var(--color-white))]"}`}>
          {action.type === "delete_task" ? <Trash2 className="h-4 w-4" aria-hidden /> : <Icon className="h-4 w-4" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.92rem] font-semibold">{status === "proposed" && !isList ? fmt.t(`ai:confirm.title.${action.type}`) : fmt.t(`ai:actions.type.${action.type}`)}</p>
          {action.summary && <p className="mt-0.5 text-[0.82rem] text-white/60">{action.summary}</p>}
        </div>
        {!isList && <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[0.72rem] font-medium ${STATUS_TONE[status]}`}>{fmt.t(`ai:actions.status.${status}`)}</span>}
      </header>

      {status === "proposed" && !preview && !isList && <p className="mt-3 text-[0.82rem] text-white/45">{fmt.t("ai:confirm.loadingDetails")}</p>}
      <Body state={state} fmt={fmt} href={href} records={records} />

      {warnings.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {warnings.map((w) => (
            <li key={w} className="flex items-start gap-2 rounded-lg border border-warm/25 bg-warm/[0.06] px-3 py-2 text-[0.82rem] text-white/85">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warm" aria-hidden />
              {w}
            </li>
          ))}
        </ul>
      )}

      {feedback && (
        <p role="status" className={`mt-3 text-[0.84rem] ${feedback.tone === "error" ? "text-accent-soft" : feedback.tone === "warning" ? "text-warm" : feedback.tone === "success" ? "text-[color:color-mix(in_srgb,#1fa37a_70%,var(--color-white))]" : "text-white/65"}`}>
          {feedback.message}
        </p>
      )}

      {!isList && (status === "proposed" || status === "failed" || status === "executing") && (
        <div className="mt-3.5 flex flex-wrap gap-2">
          <Button variant={isDestructiveAction(action) ? "danger" : "primary"} onClick={onConfirm} busy={status === "executing"} disabled={status === "executing"}>
            {status === "failed" ? fmt.t("ai:actions.tryAgain") : confirmLabel(fmt, action)}
          </Button>
          {status !== "executing" && (
            <Button variant="ghost" onClick={onReject}>
              {fmt.t("ai:actions.dismiss")}
            </Button>
          )}
        </div>
      )}
      {(noteId || openMeeting) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {openMeeting && (
            <Link href={href(meetingHref(openMeeting, openMeeting.startAt, fmt.timeZone))} className="inline-flex h-9 items-center rounded-lg border border-white/12 px-3 text-[0.84rem] text-white/85 hover:border-white/25 hover:text-white">
              {fmt.t("ai:actions.openMeeting")}
            </Link>
          )}
          {noteId && (
            <>
              <Link href={href(`/app/notes/?note=${encodeURIComponent(noteId)}`)} className="inline-flex h-9 items-center rounded-lg border border-white/12 px-3 text-[0.84rem] text-white/85 hover:border-white/25 hover:text-white">
                {fmt.t("ai:actions.openNote")}
              </Link>
              <Button variant="ghost" className="h-9!" onClick={onUndo}>
                {fmt.t("ai:actions.undo")}
              </Button>
            </>
          )}
        </div>
      )}
    </article>
  );
}
