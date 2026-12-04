"use client";

import { useRef, useState } from "react";
import { AlertCircle, CalendarCheck, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleX, MailCheck, PauseCircle, Plus } from "lucide-react";
import { useAs } from "@/lib/agenda/assistantI18n";
import { formatWhen, isRunning, type Lang, type MatterItem } from "@/lib/agenda/matters";
import { Button, IconButton } from "../ui";

export type ListFilter = "running" | "waiting" | "ended";

export const inFilter: Record<ListFilter, (m: MatterItem) => boolean> = {
  running: (m) => isRunning(m.status),
  waiting: (m) => isRunning(m.status) && m.pendingApprovals > 0,
  ended: (m) => m.status === "done" || m.status === "cancelled",
};

const FILTERS: ListFilter[] = ["running", "waiting", "ended"];

/** Rows per page; 0 shows them all. The choice is remembered in this browser. */
const PAGE_SIZES = [5, 10, 20, 0] as const;
type PageSize = (typeof PAGE_SIZES)[number];
const DEFAULT_PAGE_SIZE: PageSize = 10;
const PAGE_SIZE_KEY = "mg.assistant.pageSize";

function readPageSize(): PageSize {
  try {
    const saved = window.localStorage.getItem(PAGE_SIZE_KEY);
    const n = Number(saved);
    return saved !== null && (PAGE_SIZES as readonly number[]).includes(n) ? (n as PageSize) : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
}

function savePageSize(size: PageSize) {
  try {
    window.localStorage.setItem(PAGE_SIZE_KEY, String(size));
  } catch {
    // private window or blocked storage: the choice lasts for this visit
  }
}

function StatusIcon({ m }: { m: MatterItem }) {
  const box = "grid h-9 w-9 shrink-0 place-items-center rounded-xl [&>svg]:h-[18px] [&>svg]:w-[18px]";
  if (isRunning(m.status) && m.pendingApprovals > 0)
    return (
      <span aria-hidden className={`${box} bg-warm/12 text-warm`}>
        <AlertCircle />
      </span>
    );
  if (m.status === "paused")
    return (
      <span aria-hidden className={`${box} bg-white/[0.06] text-white/60`}>
        <PauseCircle />
      </span>
    );
  if (m.status === "done")
    return (
      <span aria-hidden className={`${box} bg-[#1fa37a]/12 text-[#1fa37a]`}>
        <CircleCheck />
      </span>
    );
  if (m.status === "cancelled")
    return (
      <span aria-hidden className={`${box} bg-white/[0.05] text-white/45`}>
        <CircleX />
      </span>
    );
  return (
    <span aria-hidden className={`${box} bg-[#4f8df9]/12 text-[color:color-mix(in_srgb,#4f8df9_75%,var(--color-white))]`}>
      <MailCheck />
    </span>
  );
}

/** The owner's matters: running, waiting for them, or ended; the open one is marked. */
export function MatterList({
  items,
  filter,
  onFilter,
  selected,
  onSelect,
  onNew,
  lang,
  zone,
}: {
  items: MatterItem[];
  filter: ListFilter;
  onFilter: (f: ListFilter) => void;
  selected: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  lang: Lang;
  zone: string;
}) {
  const t = useAs();
  const shown = items.filter(inFilter[filter]);
  const count = (f: ListFilter) => items.filter(inFilter[f]).length;

  const [size, setSize] = useState<PageSize>(readPageSize);
  // opened with a matter already chosen (a link with ?m=): start on its page
  const [page, setPage] = useState(() => {
    const at = selected ? shown.findIndex((m) => m.id === selected) : -1;
    return at > 0 && size > 0 ? Math.floor(at / size) : 0;
  });
  const top = useRef<HTMLElement>(null);

  // a new tab starts on its first page
  const [seenFilter, setSeenFilter] = useState(filter);
  if (seenFilter !== filter) {
    setSeenFilter(filter);
    setPage(0);
  }

  const per = size === 0 ? Math.max(shown.length, 1) : size;
  const pages = Math.max(1, Math.ceil(shown.length / per));

  // a matter opened from a link or from elsewhere: show the page it is on
  const [seenSelected, setSeenSelected] = useState(selected);
  if (seenSelected !== selected) {
    setSeenSelected(selected);
    const at = selected ? shown.findIndex((m) => m.id === selected) : -1;
    if (at >= 0 && Math.floor(at / per) !== page) setPage(Math.floor(at / per));
  }

  // fewer matters than before (one ended or was deleted): stay on a page that exists
  const current = Math.min(page, pages - 1);
  const first = current * per;
  const rows = shown.slice(first, first + per);
  const paged = shown.length > PAGE_SIZES[0];

  const goTo = (next: number) => {
    setPage(next);
    // on a phone the buttons are under a long list: bring its top back into view
    const box = top.current?.getBoundingClientRect();
    if (box && box.top < 0) window.scrollBy({ top: box.top - 88, behavior: "smooth" });
  };

  const choose = (next: PageSize) => {
    // the first matter on screen stays on screen
    const nextPer = next === 0 ? Math.max(shown.length, 1) : next;
    setSize(next);
    setPage(Math.floor(first / nextPer));
    savePageSize(next);
  };

  return (
    <nav ref={top} aria-label={t.list.label} className="surface flex flex-col overflow-hidden rounded-2xl">
      <div className="space-y-3 border-b border-white/[0.06] p-3">
        <Button variant="meeting" onClick={onNew} className="w-full">
          <Plus className="h-4 w-4" aria-hidden />
          {t.home.newMatter}
        </Button>
        <div role="group" aria-label={t.list.filters} className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1">
          {FILTERS.map((f) => {
            const n = count(f);
            const on = f === filter;
            const alert = f === "waiting" && n > 0;
            return (
              <button
                key={f}
                type="button"
                aria-pressed={on}
                aria-label={`${t.list[f]}: ${n}`}
                title={t.list[f]}
                onClick={() => onFilter(f)}
                className={`relative flex min-w-0 flex-col items-center rounded-lg px-1 pt-1.5 pb-2 transition-colors ${on ? "bg-white/[0.1] shadow-[0_1px_3px_rgba(0,0,0,0.22)]" : "hover:bg-white/[0.05]"}`}
              >
                <span className={`relative text-[1.08rem] leading-tight font-semibold tabular-nums ${alert ? "text-warm" : on ? "text-white" : "text-white/70"}`}>
                  {n}
                  {alert && <span aria-hidden className="absolute top-0.5 -right-2 h-1.5 w-1.5 rounded-full bg-warm" />}
                </span>
                <span className={`mt-0.5 w-full truncate text-center text-[0.72rem] leading-tight ${on ? "font-medium text-white/85" : "text-white/50"}`}>{t.list.tab[f]}</span>
                {on && <span aria-hidden className="absolute inset-x-6 bottom-[3px] h-[2px] rounded-full bg-[#4f8df9]" />}
              </button>
            );
          })}
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="px-4 py-8 text-center text-[0.86rem] text-white/50">{t.list.empty[filter]}</p>
      ) : (
        <ul className={`divide-y divide-white/[0.06] ${size === 0 && paged ? "lg:max-h-[calc(100dvh-19rem)] lg:overflow-y-auto lg:overscroll-contain" : ""}`}>
          {rows.map((m) => {
            const active = m.id === selected;
            const waiting = isRunning(m.status) && m.pendingApprovals > 0;
            // the booked meeting keeps its line also while something waits for the owner
            const meeting = m.meeting && isRunning(m.status) ? t.list.meeting(formatWhen(m.meeting.start, lang, zone)) : null;
            const sub = waiting ? t.list.waitingCount(m.pendingApprovals) : (meeting ?? t.status[m.status]);
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onSelect(m.id)}
                  aria-current={active ? "true" : undefined}
                  className={`flex w-full items-center gap-3 px-3 py-3 text-left transition-colors ${active ? "bg-white/[0.08]" : "hover:bg-white/[0.035]"}`}
                >
                  <StatusIcon m={m} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9rem] font-medium">{m.title || "-"}</span>
                    <span className={`mt-0.5 flex items-center gap-1.5 truncate text-[0.76rem] ${waiting ? "text-warm" : "text-white/50"}`}>
                      {meeting && !waiting && <CalendarCheck className="h-3 w-3 shrink-0" aria-hidden />}
                      <span className="truncate">{sub}</span>
                    </span>
                    {meeting && waiting && (
                      <span className="mt-0.5 flex items-center gap-1.5 truncate text-[0.76rem] text-white/50">
                        <CalendarCheck className="h-3 w-3 shrink-0" aria-hidden />
                        <span className="truncate">{meeting}</span>
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {paged && (
        <div className="flex items-center gap-2 border-t border-white/[0.06] px-3 py-2">
          <label className="relative shrink-0">
            <span className="sr-only">{t.list.pages.perPage}</span>
            <select
              value={size}
              onChange={(e) => choose(Number(e.target.value) as PageSize)}
              className="h-8 cursor-pointer appearance-none rounded-lg border border-white/10 bg-white/[0.03] pr-7 pl-2.5 text-[0.78rem] text-white/75 transition-colors hover:border-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4f8df9]/60 [&>option]:bg-panel"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? t.list.pages.all : t.list.pages.size(n)}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-white/50" />
          </label>
          <span aria-live="polite" className="min-w-0 flex-1 truncate text-right text-[0.78rem] text-white/55 tabular-nums">
            {t.list.pages.range(first + 1, first + rows.length, shown.length)}
          </span>
          {pages > 1 && (
            <span className="flex shrink-0 items-center">
              <IconButton label={t.list.pages.previous} onClick={() => goTo(current - 1)} disabled={current === 0} className="h-8! w-8!">
                <ChevronLeft className="h-4 w-4" />
              </IconButton>
              <IconButton label={t.list.pages.next} onClick={() => goTo(current + 1)} disabled={current >= pages - 1} className="h-8! w-8!">
                <ChevronRight className="h-4 w-4" />
              </IconButton>
            </span>
          )}
        </div>
      )}
    </nav>
  );
}
