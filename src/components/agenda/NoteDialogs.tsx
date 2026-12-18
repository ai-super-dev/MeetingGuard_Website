"use client";

/*
 * The note editor and its meeting picker, as the app's NoteEditor and
 * MeetingPicker: title, text, category, pin and a linked meeting. Used by the
 * Notes page and by a meeting's details ("Add a note").
 */

import { useState } from "react";
import { CalendarDays, Link2, Search, Trash2, X } from "lucide-react";
import { useNow } from "@/lib/agenda/hooks";
import { useF } from "@/lib/agenda/featuresI18n";
import { useA } from "@/lib/agenda/i18n";
import { draftFromNote, draftToInput, draftToPatch, isDraftDirty, meetingChoices, newNoteDraft, validateNoteDraft, type NoteDraft } from "@/lib/agenda/notes";
import { NOTE_CATEGORIES, NOTE_CONTENT_MAX, NOTE_TITLE_MAX } from "@/lib/agenda/records";
import { createNote, deleteNote, displayZone, restoreNote, updateNote, useAgenda } from "@/lib/agenda/store";
import { dayKey, fmtDay, fmtTime } from "@/lib/agenda/time";
import type { Meeting, Note } from "@/lib/agenda/types";
import { useLang } from "@/lib/language";
import { ChoiceChips, FloatField, Helper, Subheading, Switch } from "./form";
import { Button, Dialog, IconButton, useToast } from "./ui";

/** What the editor opens: an existing note, or a new one (optionally linked to a meeting). */
export type NoteTarget = { id: string } | { meetingId?: string | null };

/** "Tue, Dec 22, 10:00" in the agenda's zone. */
export function useMeetingWhen() {
  const lang = useLang();
  const s = useAgenda();
  const zone = displayZone(s);
  return (m: Pick<Meeting, "startAt" | "allDay" | "timezone">) => {
    const start = new Date(m.startAt);
    const day = fmtDay(dayKey(start, m.allDay ? m.timezone : zone), lang, { weekday: "short", month: "short", day: "numeric" });
    return m.allDay ? day : `${day}, ${fmtTime(start, lang, zone)}`;
  };
}

export function NoteEditor({ target, onClose }: { target: NoteTarget; onClose: () => void }) {
  const f = useF().notes;
  const a = useA();
  const s = useAgenda();
  const toast = useToast();
  const when = useMeetingWhen();
  const existing = "id" in target ? (s.notes.find((n) => n.id === target.id) ?? null) : null;
  const [original] = useState<NoteDraft>(() => (existing ? draftFromNote(existing) : newNoteDraft("meetingId" in target ? (target.meetingId ?? null) : null)));
  const [d, setD] = useState<NoteDraft>(original);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<NoteDraft>) => setD((x) => ({ ...x, ...patch }));

  // deleted on another device while open
  if ("id" in target && !existing && !busy) {
    return (
      <Dialog title={f.editTitle} onClose={onClose} size="sm" footer={<Button onClick={onClose}>{a.common.close}</Button>}>
        <p className="text-[0.92rem] text-white/70">{f.gone}</p>
      </Dialog>
    );
  }

  const errors = validateNoteDraft(d);
  const dirty = isDraftDirty(d, original);
  const linked = d.meetingId ? (s.meetings.find((m) => m.id === d.meetingId) ?? null) : null;
  const titleError = touched && errors.title ? (errors.title === "required" ? f.titleRequired : f.titleTooLong(NOTE_TITLE_MAX)) : undefined;

  const close = () => (dirty && !busy ? setConfirmDiscard(true) : onClose());

  const save = async () => {
    setTouched(true);
    if (Object.keys(errors).length) return;
    if (existing) {
      const patch = draftToPatch(existing, d);
      if (!patch) return onClose();
      setBusy(true);
      try {
        await updateNote(existing.id, patch);
        toast(f.saved);
        onClose();
      } catch {
        setBusy(false);
        toast(a.errors.save, { tone: "error" });
      }
      return;
    }
    setBusy(true);
    try {
      await createNote(draftToInput(d));
      toast(f.saved);
      onClose();
    } catch {
      setBusy(false);
      toast(a.errors.save, { tone: "error" });
    }
  };

  return (
    <>
      <Dialog
        title={existing ? f.editTitle : f.newTitle}
        onClose={close}
        size="lg"
        footer={
          <>
            {existing && (
              <Button variant="ghost" className="mr-auto text-accent-soft hover:text-accent" onClick={() => setConfirmDelete(true)} data-note-delete>
                <Trash2 className="h-4 w-4" aria-hidden />
                {f.deleteNote}
              </Button>
            )}
            <Button onClick={close}>{a.common.cancel}</Button>
            <Button variant="primary" onClick={save} busy={busy} data-note-save>
              {f.save}
            </Button>
          </>
        }
      >
        <div className="space-y-4" data-note-editor>
          <FloatField label={f.titleLabel} value={d.title} onChange={(title) => set({ title })} error={titleError} maxLength={NOTE_TITLE_MAX + 20} autoFocus />
          <div>
            <label className="sr-only" htmlFor="note-content">
              {f.contentLabel}
            </label>
            <textarea
              id="note-content"
              value={d.content}
              onChange={(e) => set({ content: e.target.value })}
              placeholder={f.contentPlaceholder}
              rows={9}
              className={`min-h-[180px] w-full resize-y rounded-lg border bg-transparent px-3 py-2.5 text-[0.92rem] leading-relaxed text-white outline-none placeholder:text-white/35 ${errors.content ? "border-accent" : "border-white/20 hover:border-white/35 focus:border-white/60"}`}
            />
            <p className={`mt-1 text-right text-[0.74rem] ${errors.content ? "text-accent-soft" : "text-white/45"}`}>
              {errors.content ? f.contentTooLong(NOTE_CONTENT_MAX) : f.characters(d.content.length, NOTE_CONTENT_MAX)}
            </p>
          </div>
          <div>
            <Subheading>{f.category}</Subheading>
            <ChoiceChips label={f.category} value={d.category} options={NOTE_CATEGORIES.map((c) => ({ value: c, label: f.categories[c] }))} onChange={(category) => set({ category })} />
          </div>
          <div>
            <Switch label={f.pinLabel} checked={d.pinned} onChange={(pinned) => set({ pinned })} />
            <Helper>{f.pinHint}</Helper>
          </div>
          <div>
            <Subheading>{f.meeting}</Subheading>
            {d.meetingId ? (
              <div className="flex items-center gap-3 rounded-xl border border-white/[0.1] px-3 py-2.5">
                <CalendarDays className="h-4 w-4 shrink-0 text-white/55" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9rem] font-medium">{linked ? linked.title : f.meetingGone}</span>
                  {linked && <span className="block text-[0.78rem] text-white/55">{when(linked)}</span>}
                </span>
                <Button className="h-8! px-3! text-[0.8rem]!" onClick={() => setPicking(true)}>
                  {f.changeMeeting}
                </Button>
                <IconButton label={f.unlinkMeeting} onClick={() => set({ meetingId: null })}>
                  <X className="h-4 w-4" />
                </IconButton>
              </div>
            ) : (
              <>
                <p className="mb-2 text-[0.82rem] text-white/55">{f.meetingNone}</p>
                <Button onClick={() => setPicking(true)} data-note-link>
                  <Link2 className="h-4 w-4" aria-hidden />
                  {f.linkMeeting}
                </Button>
              </>
            )}
          </div>
        </div>
      </Dialog>
      {picking && (
        <MeetingPicker
          selected={d.meetingId}
          onClose={() => setPicking(false)}
          onPick={(meetingId) => {
            set({ meetingId });
            setPicking(false);
          }}
        />
      )}
      {confirmDiscard && (
        <Dialog
          title={f.discardTitle}
          onClose={() => setConfirmDiscard(false)}
          size="sm"
          footer={
            <>
              <Button onClick={() => setConfirmDiscard(false)} data-autofocus>
                {f.keepEditing}
              </Button>
              <Button variant="danger" onClick={onClose}>
                {f.discard}
              </Button>
            </>
          }
        >
          <p className="text-[0.92rem] text-white/70">{f.discardMessage}</p>
        </Dialog>
      )}
      {confirmDelete && existing && <DeleteNoteDialog note={existing} onClose={() => setConfirmDelete(false)} onDeleted={onClose} />}
    </>
  );
}

export function DeleteNoteDialog({ note, onClose, onDeleted }: { note: Note; onClose: () => void; onDeleted?: () => void }) {
  const f = useF().notes;
  const a = useA();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      title={f.deleteTitle(note.title)}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button onClick={onClose} data-autofocus>
            {a.common.cancel}
          </Button>
          <Button
            variant="danger"
            busy={busy}
            data-note-delete-confirm
            onClick={async () => {
              setBusy(true);
              try {
                await deleteNote(note.id);
                toast(f.deleted, { action: { label: f.undo, run: () => void restoreNote(note).catch(() => toast(a.errors.save, { tone: "error" })) } });
                onClose();
                onDeleted?.();
              } catch {
                setBusy(false);
                toast(a.errors.save, { tone: "error" });
              }
            }}
          >
            {f.deleteConfirm}
          </Button>
        </>
      }
    >
      <p className="text-[0.92rem] text-white/70">{f.deleteMessage}</p>
    </Dialog>
  );
}

function MeetingPicker({ selected, onClose, onPick }: { selected: string | null; onClose: () => void; onPick: (id: string) => void }) {
  const f = useF().notes;
  const s = useAgenda();
  const now = useNow();
  const when = useMeetingWhen();
  const [query, setQuery] = useState("");
  const { upcoming, past } = meetingChoices(s.meetings, now, query);
  const none = !upcoming.length && !past.length;
  const group = (title: string, list: Meeting[]) =>
    list.length > 0 && (
      <section className="mt-4 first:mt-0">
        <h3 className="mb-1.5 px-1 text-[0.76rem] font-semibold tracking-wide text-white/50 uppercase">{title}</h3>
        <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08]">
          {list.slice(0, 60).map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => onPick(m.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.04]" data-pick-meeting={m.id}>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[0.9rem] font-medium ${m.status === "cancelled" ? "text-white/50 line-through" : ""}`}>{m.title}</span>
                  <span className="block text-[0.78rem] text-white/55">
                    {when(m)}
                    {m.status === "cancelled" && ` · ${f.cancelled}`}
                  </span>
                </span>
                {m.id === selected && <span className="shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[0.72rem] text-white/70">{f.linked}</span>}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <Dialog title={f.pickerTitle} onClose={onClose}>
      <div className="mb-4 flex h-10 items-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-3 focus-within:border-white/35">
        <Search className="h-4 w-4 shrink-0 text-white/45" aria-hidden />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={f.pickerSearch} aria-label={f.pickerSearch} className="h-full min-w-0 flex-1 bg-transparent text-[0.92rem] text-white outline-none placeholder:text-white/40" />
      </div>
      {none ? (
        <p className="py-6 text-center text-[0.88rem] text-white/55">{query ? f.pickerNoMatch : f.pickerEmpty}</p>
      ) : (
        <>
          {group(f.upcoming, upcoming)}
          {group(f.past, past)}
        </>
      )}
    </Dialog>
  );
}
