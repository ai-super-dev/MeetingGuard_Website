"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, Loader2, NotebookPen, Pin, PinOff, Plus, Search, SearchX, Trash2, X } from "lucide-react";
import { AgendaFrame } from "@/components/agenda/Frame";
import { useMeetingFlows } from "@/components/agenda/MeetingFlows";
import { DeleteNoteDialog, NoteEditor, useMeetingWhen, type NoteTarget } from "@/components/agenda/NoteDialogs";
import { Button, IconButton, Spinner, useToast } from "@/components/agenda/ui";
import { useF } from "@/lib/agenda/featuresI18n";
import { useNow } from "@/lib/agenda/hooks";
import { useA } from "@/lib/agenda/i18n";
import { countByCategory, filterNotes, NOTE_FILTERS, sortNotes, type NoteFilter } from "@/lib/agenda/notes";
import { updateNote, useAgenda } from "@/lib/agenda/store";
import type { Note } from "@/lib/agenda/types";
import { useLang } from "@/lib/language";

export function NotesPage() {
  const f = useF();
  return (
    <AgendaFrame title={f.notes.title}>
      <Notes />
    </AgendaFrame>
  );
}

const CATEGORY_TONE: Record<Note["category"], string> = {
  general: "bg-white/[0.07] text-white/65",
  work: "bg-[#4f8df9]/15 text-[color:color-mix(in_srgb,#4f8df9_70%,var(--color-white))]",
  ideas: "bg-warm/15 text-warm",
  personal: "bg-[#1fa37a]/15 text-[color:color-mix(in_srgb,#1fa37a_65%,var(--color-white))]",
};

function Notes() {
  const f = useF().notes;
  const s = useAgenda();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<NoteFilter>("all");
  // ?note=<id> opens that note (a link from a meeting), ?new=1 a new one (this page renders in the browser only)
  const [editing, setEditing] = useState<NoteTarget | null>(() => {
    if (typeof window === "undefined") return null;
    const q = new URLSearchParams(window.location.search);
    const id = q.get("note");
    return id ? { id } : q.get("new") === "1" ? { meetingId: q.get("meeting") } : null;
  });
  const [deleting, setDeleting] = useState<Note | null>(null);
  const flows = useMeetingFlows();

  // the address loses the parameters once they are read
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has("note") || q.has("new")) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  const meetingTitle = (id: string) => s.meetings.find((m) => m.id === id)?.title ?? null;
  const counts = countByCategory(s.notes);
  const shown = sortNotes(filterNotes(s.notes, query, filter, meetingTitle));

  return (
    <div className="mx-auto w-full max-w-[max(1180px,84%)]" data-notes-page>
      <div className="flex items-center gap-3 max-sm:flex-col max-sm:items-stretch">
        <div className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] pr-1 pl-4 transition-colors focus-within:border-white/30 max-sm:flex-none">
          <Search className="h-[18px] w-[18px] shrink-0 text-white/45" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={f.search}
            aria-label={f.search}
            autoComplete="off"
            data-notes-search
            className="h-full min-w-0 flex-1 bg-transparent text-[0.95rem] text-white outline-none placeholder:text-white/40"
          />
          {query && (
            <IconButton label={f.clearSearch} onClick={() => setQuery("")}>
              <X className="h-4 w-4" />
            </IconButton>
          )}
        </div>
        <Button variant="primary" onClick={() => setEditing({})} className="h-11! shrink-0" data-new-note>
          <Plus className="h-4 w-4" aria-hidden />
          {f.add}
        </Button>
      </div>

      <div role="radiogroup" aria-label={f.filters} className="mt-4 flex flex-wrap gap-2">
        {NOTE_FILTERS.map((c) => {
          const on = filter === c;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setFilter(c)}
              data-note-filter={c}
              className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[0.84rem] transition-colors ${on ? "border-transparent bg-white/[0.13] font-medium text-white" : "border-white/12 text-white/70 hover:border-white/25 hover:text-white"}`}
            >
              {c === "all" ? f.all : f.categories[c]}
              <span className={`text-[0.75rem] tabular-nums ${on ? "text-white/70" : "text-white/45"}`}>{counts[c]}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        {!s.notesReady ? (
          <Spinner label={f.loading} />
        ) : s.notes.length === 0 ? (
          <Empty icon={<NotebookPen className="h-6 w-6" />} title={f.emptyTitle} body={f.emptyBody} action={f.emptyAction} onAction={() => setEditing({})} />
        ) : shown.length === 0 ? (
          <Empty
            icon={<SearchX className="h-6 w-6" />}
            title={f.noMatchTitle}
            body={f.noMatchBody}
            action={f.clearFilters}
            onAction={() => {
              setQuery("");
              setFilter("all");
            }}
          />
        ) : (
          <>
            <p className="mb-3 px-1 text-[0.8rem] text-white/50" aria-live="polite">
              {f.count(shown.length)}
            </p>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-notes-list>
              {shown.map((n) => (
                <NoteCard key={n.id} note={n} onOpen={() => setEditing({ id: n.id })} onDelete={() => setDeleting(n)} onMeeting={(id) => flows.details({ id, key: "" })} />
              ))}
            </ul>
          </>
        )}
      </div>

      {editing && <NoteEditor target={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteNoteDialog note={deleting} onClose={() => setDeleting(null)} />}
      {flows.dialogs}
    </div>
  );
}

function Empty({ icon, title, body, action, onAction }: { icon: ReactNode; title: string; body: string; action: string; onAction: () => void }) {
  return (
    <div className="surface flex flex-col items-center rounded-2xl px-6 py-12 text-center">
      <span aria-hidden className="grid h-12 w-12 place-items-center rounded-xl bg-white/[0.06] text-white/60">
        {icon}
      </span>
      <p className="mt-3 text-[1rem] font-semibold">{title}</p>
      <p className="mt-1 max-w-[420px] text-[0.86rem] text-white/55">{body}</p>
      <Button variant="primary" className="mt-5" onClick={onAction}>
        {action}
      </Button>
    </div>
  );
}

/** "Updated today at 10:24", "Updated Dec 3". */
function useUpdatedLabel() {
  const lang = useLang();
  const now = useNow();
  return (iso: string) => {
    const d = new Date(iso);
    const sameDay = d.toDateString() === new Date(now || Date.now()).toDateString();
    return sameDay
      ? new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", { hour: "numeric", minute: "2-digit" }).format(d)
      : new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", { month: "short", day: "numeric", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }).format(d);
  };
}

function NoteCard({ note: n, onOpen, onDelete, onMeeting }: { note: Note; onOpen: () => void; onDelete: () => void; onMeeting: (id: string) => void }) {
  const f = useF().notes;
  const a = useA();
  const s = useAgenda();
  const toast = useToast();
  const when = useMeetingWhen();
  const updated = useUpdatedLabel();
  const [pinning, setPinning] = useState(false);
  const meeting = n.meetingId ? (s.meetings.find((m) => m.id === n.meetingId) ?? null) : null;

  const togglePin = async () => {
    setPinning(true);
    try {
      await updateNote(n.id, { pinned: !n.pinned });
      toast(n.pinned ? f.unpinnedToast : f.pinnedToast);
    } catch {
      toast(a.errors.save, { tone: "error" });
    } finally {
      setPinning(false);
    }
  };

  return (
    <li className="surface group relative flex min-h-[150px] flex-col rounded-2xl" data-note-card={n.id}>
      <button type="button" onClick={onOpen} aria-label={f.open(n.title)} className="flex min-w-0 flex-1 flex-col px-4 pt-4 pb-3 text-left">
        <span className="flex items-center gap-2 pr-16">
          <span className={`rounded-md px-2 py-0.5 text-[0.72rem] font-medium ${CATEGORY_TONE[n.category]}`}>{f.categories[n.category]}</span>
          {n.pinned && (
            <span className="inline-flex items-center gap-1 text-[0.72rem] font-medium text-white/60">
              <Pin className="h-3 w-3" aria-hidden />
              {f.pinned}
            </span>
          )}
        </span>
        <span className="mt-2.5 line-clamp-2 text-[0.98rem] leading-snug font-semibold break-words">{n.title}</span>
        {n.content && <span className="mt-1.5 line-clamp-3 text-[0.85rem] leading-relaxed whitespace-pre-line text-white/60">{n.content}</span>}
        <span className="mt-auto pt-3 text-[0.74rem] text-white/45">{f.updated(updated(n.updatedAt))}</span>
      </button>
      {n.meetingId && (
        <div className="border-t border-white/[0.06] px-4 py-2.5">
          {meeting ? (
            <button type="button" onClick={() => onMeeting(meeting.id)} className="flex w-full min-w-0 items-center gap-2 text-left text-[0.8rem] text-white/70 hover:text-white">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{meeting.title}</span>
              <span className="shrink-0 text-white/45">· {when(meeting)}</span>
            </button>
          ) : (
            <p className="text-[0.78rem] text-white/45">{f.meetingGone}</p>
          )}
        </div>
      )}
      <div className="absolute top-2.5 right-2.5 flex gap-0.5">
        <IconButton label={n.pinned ? f.unpin(n.title) : f.pin(n.title)} onClick={togglePin} disabled={pinning} data-note-pin={n.id}>
          {pinning ? <Loader2 className="h-4 w-4 animate-spin" /> : n.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
        </IconButton>
        <IconButton label={`${f.deleteNote}: ${n.title}`} onClick={onDelete} data-note-trash={n.id}>
          <Trash2 className="h-4 w-4" />
        </IconButton>
      </div>
    </li>
  );
}
