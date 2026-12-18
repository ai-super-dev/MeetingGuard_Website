/*
 * The Notes screen, as the app's src/screens/notes/notesModel.ts: search and
 * categories, the order of the list, the editor's draft (checks, only the
 * changed fields) and the meetings a note can be linked to. Pure.
 */

import { NOTE_CONTENT_MAX, NOTE_TITLE_MAX } from "./records";
import type { Meeting, Note, NoteCategory, NoteInput, NotePatch } from "./types";

export const NOTE_FILTERS = ["all", "general", "work", "ideas", "personal"] as const;
export type NoteFilter = (typeof NOTE_FILTERS)[number];

/** Lower case, accents removed ("Reunión" matches "reunion"). */
export function normalizeForSearch(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

/** Pinned first, then the most recently changed, as in the app. */
export function sortNotes(notes: readonly Note[]) {
  return [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
}

/** Notes of the category whose title, text or linked meeting's title holds every word of the query. */
export function filterNotes(notes: readonly Note[], query: string, category: NoteFilter, meetingTitle: (id: string) => string | null) {
  const words = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  return notes.filter((n) => {
    if (category !== "all" && n.category !== category) return false;
    if (!words.length) return true;
    const linked = n.meetingId ? (meetingTitle(n.meetingId) ?? "") : "";
    const haystack = normalizeForSearch(`${n.title}\n${n.content}\n${linked}`);
    return words.every((w) => haystack.includes(w));
  });
}

export function countByCategory(notes: readonly Note[]): Record<NoteFilter, number> {
  const counts = { all: 0, general: 0, work: 0, ideas: 0, personal: 0 };
  for (const n of notes) {
    counts.all += 1;
    counts[n.category] += 1;
  }
  return counts;
}

export type NoteDraft = { title: string; content: string; category: NoteCategory; meetingId: string | null; pinned: boolean };

export const newNoteDraft = (meetingId: string | null = null): NoteDraft => ({ title: "", content: "", category: "general", meetingId, pinned: false });
export const draftFromNote = (n: Note): NoteDraft => ({ title: n.title, content: n.content, category: n.category, meetingId: n.meetingId, pinned: n.pinned });

export type NoteDraftErrors = { title?: "required" | "tooLong"; content?: "tooLong" };

export function validateNoteDraft(d: NoteDraft): NoteDraftErrors {
  const errors: NoteDraftErrors = {};
  const title = d.title.trim();
  if (!title) errors.title = "required";
  else if (title.length > NOTE_TITLE_MAX) errors.title = "tooLong";
  if (d.content.length > NOTE_CONTENT_MAX) errors.content = "tooLong";
  return errors;
}

/** Trailing blank lines and spaces are not kept (leading indentation is). */
const cleanContent = (content: string) => content.replace(/\s+$/, "");

export const draftToInput = (d: NoteDraft): NoteInput => ({ title: d.title.trim(), content: cleanContent(d.content), category: d.category, meetingId: d.meetingId, pinned: d.pinned });

/** Only what the user changed; null when nothing did. */
export function draftToPatch(n: Note, d: NoteDraft): NotePatch | null {
  const next = draftToInput(d);
  const patch: NotePatch = {};
  if (next.title !== n.title) patch.title = next.title;
  if (next.content !== n.content) patch.content = next.content;
  if (next.category !== n.category) patch.category = next.category;
  if (next.meetingId !== n.meetingId) patch.meetingId = next.meetingId;
  if (next.pinned !== n.pinned) patch.pinned = next.pinned;
  return Object.keys(patch).length ? patch : null;
}

export function isDraftDirty(d: NoteDraft, original: NoteDraft) {
  return (
    d.title.trim() !== original.title.trim() ||
    cleanContent(d.content) !== cleanContent(original.content) ||
    d.category !== original.category ||
    d.meetingId !== original.meetingId ||
    d.pinned !== original.pinned
  );
}

const endMs = (m: Pick<Meeting, "startAt" | "durationMinutes">) => Date.parse(m.startAt) + Math.max(m.durationMinutes, 0) * 60_000;

/** Meetings a note can be linked to: not finished (soonest first) and finished (latest first), filtered by the query. */
export function meetingChoices(meetings: readonly Meeting[], now: number, query: string) {
  const words = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  const upcoming: Meeting[] = [];
  const past: Meeting[] = [];
  for (const m of meetings) {
    if (m.deletedAt !== null) continue;
    if (words.length) {
      const haystack = normalizeForSearch(`${m.title}\n${m.location?.address ?? ""}`);
      if (!words.every((w) => haystack.includes(w))) continue;
    }
    (endMs(m) >= now ? upcoming : past).push(m);
  }
  upcoming.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  past.sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));
  return { upcoming, past };
}
