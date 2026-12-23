/*
 * The AI chat on the website (W3): the phone's assistant engine (ported in
 * this folder) wired to the website store, the app's Firebase project and the
 * signed-in user. One chat per page, shared with the phone through
 * users/{uid}/assistant/thread. Nothing changes before the user confirms
 * (notes save at once with Undo, as on the phone).
 */
import { useEffect, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/routes";
import { AI_THREAD_SYNC, LIVE, MATTERS_ENABLED } from "../config";
import * as store from "../store";
import { dayKey, fmtDay, fmtDuration, fmtTime, fromZoned, isDayKey } from "../time";
import type { Meeting } from "../types";
import { chatT } from "./chatI18n";
import { createAssistantClient } from "./client";
import { createAssistantController, type AssistantController } from "./controller";
import { createExecutedStore } from "./executed";
import { createActionExecutor, type ChatDataPort, type ShareAdapter } from "./executor";
import type { AssistantFormatter } from "./presentation";
import { browserStorage, createThreadStore } from "./threadStore";
import { createThreadSync, type ThreadDocData, type ThreadRemote } from "./threadSync";
import type { AssistantSnapshot } from "./types";

let lang: Lang = "en";

const shownZone = () => store.displayZone(store.readAgenda());

/** Dates and times the way the rest of the agenda shows them, in the page language. */
export function chatFormatter(language: Lang = lang): AssistantFormatter {
  const zone = shownZone();
  const dayOf = (value: string) => (isDayKey(value.slice(0, 10)) && value.length <= 19 && !/[zZ+]/.test(value.slice(10)) ? value.slice(0, 10) : dayKey(new Date(value), zone));
  const shortDay = (day: string) => fmtDay(day, language, { weekday: "short", month: "short", day: "numeric", year: day.slice(0, 4) === String(new Date().getFullYear()) ? undefined : "numeric" });
  return {
    t: (key, params) => chatT(language, key, params),
    language,
    timeZone: zone,
    meetingTime(m: Pick<Meeting, "startAt" | "durationMinutes" | "allDay" | "date">) {
      if (m.allDay) return `${shortDay(m.date)}, ${chatT(language, "ai:values.allDay")}`;
      const start = new Date(m.startAt);
      const end = new Date(start.getTime() + m.durationMinutes * 60_000);
      const startDay = dayKey(start, zone);
      const endDay = dayKey(end, zone);
      const to = endDay === startDay ? fmtTime(end, language, zone) : `${shortDay(endDay)} ${fmtTime(end, language, zone)}`;
      return `${shortDay(startDay)}, ${fmtTime(start, language, zone)} - ${to}`;
    },
    duration: (minutes) => fmtDuration(minutes),
    dateTime: (value) => `${shortDay(dayKey(new Date(value), zone))} ${fmtTime(new Date(value), language, zone)}`,
    date: (value) => shortDay(dayOf(value)),
    time(value) {
      // a task's local "YYYY-MM-DDTHH:mm:00" (no zone) is a wall-clock time in the shown zone
      const local = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
      if (local && !/[zZ+]|-\d{2}:\d{2}$/.test(value.slice(16))) return fmtTime(fromZoned(local[1], local[2], zone), language, zone);
      return fmtTime(new Date(value), language, zone);
    },
    relative(value, now = new Date()) {
      const ms = Date.parse(value) - now.getTime();
      const rtf = new Intl.RelativeTimeFormat(language === "es" ? "es-ES" : "en-US", { numeric: "auto" });
      const hours = Math.round(ms / 3_600_000);
      if (Math.abs(hours) < 24) return hours === 0 ? rtf.format(Math.round(ms / 60_000), "minute") : rtf.format(hours, "hour");
      return rtf.format(Math.round(ms / 86_400_000), "day");
    },
  };
}

/** The store the executor writes through: the same saves as the agenda's forms. */
const data: ChatDataPort = {
  meetings: () => store.readAgenda().meetings,
  createMeeting: (input, id) => store.createMeeting(input, lang, { id }),
  updateMeeting: (id, patch) => store.updateMeeting(id, patch),
  removeMeeting: (id) => store.removeMeeting(id),
  updateOccurrence: (id, key, patch) => store.updateOccurrence(id, key, patch),
  cancelOccurrence: (id, key) => store.cancelOccurrence(id, key),
  editFollowing: (id, key, patch) => store.editFollowing(id, key, patch),
  deleteFollowing: (id, key) => store.deleteFollowing(id, key),
  tasks: () => store.readAgenda().tasks,
  createTask: (input, id) => store.createTask(input, { id, source: "ai_chat" }),
  updateTask: (id, patch) => store.updateTask(id, patch),
  deleteTask: (id) => store.deleteTask(id),
  notes: () => store.readAgenda().notes,
  createNote: (input, id) => store.createNote(input, { id }),
  deleteNote: (id) => store.deleteNote(id),
  googleCalendarConnected: () => store.readAgenda().prefs.googleCalendarSyncEnabled,
  todoListName: () => {
    const p = store.readAgenda().prefs;
    return p.todoListId ? (p.todoListName ?? "Microsoft To Do") : null;
  },
  gtasksListName: () => {
    const p = store.readAgenda().prefs;
    return p.gtasksListId ? (p.gtasksListName ?? "Google Tasks") : null;
  },
};

/** Text the page copied because the browser has no share panel (the chat shows "Copied"). */
let copiedListener: (() => void) | null = null;
export const onChatCopied = (listener: (() => void) | null) => {
  copiedListener = listener;
};

const sharing: ShareAdapter = {
  async openMailComposer(url) {
    if (typeof window === "undefined") throw new Error("No window");
    window.location.href = url;
  },
  async shareText({ title, message }) {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: message });
        return "shared";
      } catch (error) {
        if ((error as { name?: string }).name === "AbortError") return "dismissed";
      }
    }
    await navigator.clipboard.writeText(`${title}\n\n${message}`);
    copiedListener?.();
    return "shared";
  },
};

const remote: ThreadRemote | null =
  LIVE && AI_THREAD_SYNC
    ? {
        transact: async (uid, decide) => (await import("../firebase")).transactThread(uid, (current) => decide(current as ThreadDocData | null)) as Promise<{ current: ThreadDocData | null; written: ThreadDocData | null }>,
        listen(uid, on) {
          let stop: (() => void) | null = null;
          let ended = false;
          void import("../firebase").then((r) => {
            if (ended) return;
            stop = r.listenThread(
              uid,
              (doc, fromCache) => on(doc as ThreadDocData | null, fromCache),
              (error) => console.warn("[ai.threadSync] live chat history stopped", (error as { code?: string }).code ?? ""),
            );
          });
          return () => {
            ended = true;
            stop?.();
          };
        },
      }
    : null;

const visibility = {
  subscribe(listener: () => void) {
    if (typeof document === "undefined") return () => {};
    const on = () => document.visibilityState === "visible" && listener();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  },
};

let controller: AssistantController | null = null;

function getController(): AssistantController {
  if (controller) return controller;
  const executed = createExecutedStore(browserStorage);
  const executor = createActionExecutor({ data, sharing, executed, getUid: () => store.readAgenda().user?.uid ?? null, getFormatter: () => chatFormatter() });
  const client = createAssistantClient({
    getTransport: () => (LIVE ? { call: async (request, { timeoutMs }) => (await import("../firebase")).callFunction("assistant", request, timeoutMs) } : null),
    isOffline: () => typeof navigator !== "undefined" && navigator.onLine === false,
  });
  const sync = createThreadSync({ remote, storage: browserStorage, foreground: visibility });
  const created = createAssistantController({
    client,
    executor,
    store: createThreadStore(browserStorage),
    getContext: () => ({ language: lang, timezone: shownZone(), now: new Date() }),
    requestsEnabled: () => MATTERS_ENABLED,
    sync,
  });
  controller = created;

  // follows the signed-in user; the cards are checked again when the records change
  let uid: string | null = null;
  let records: unknown[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  const follow = () => {
    const s = store.readAgenda();
    const next = s.ready ? (s.user?.uid ?? null) : uid;
    if (next !== uid) {
      const ended = uid !== null && next === null;
      uid = next;
      if (ended) void created.endSession();
      else void created.setUid(next);
    }
    const now = [s.meetings, s.tasks, s.notes, s.prefs];
    if (now.some((x, i) => x !== records[i])) {
      records = now;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void created.refreshPreviews(), 400);
    }
  };
  store.subscribeAgenda(follow);
  follow();
  return created;
}

const EMPTY: AssistantSnapshot = { uid: null, isLoaded: false, thread: { messages: [], actions: {}, usage: null, followUpsRequested: [] }, isSending: false, error: null, failedRequest: null, followUpInFlight: null, debriefInFlight: null };

/** The chat, live, in the page language. */
export function useChat(language: Lang): { snapshot: AssistantSnapshot; chat: AssistantController | null; fmt: AssistantFormatter } {
  useEffect(() => setChatLanguage(language), [language]);
  const snapshot = useSyncExternalStore(
    (listener) => getController().subscribe(listener),
    () => getController().getSnapshot(),
    () => EMPTY,
  );
  return { snapshot, chat: controller, fmt: chatFormatter(language) };
}

/** The language the chat answers in and writes new meetings with (the page's). */
function setChatLanguage(language: Lang) {
  lang = language;
}

/** The chat outside React (for example "New with AI" in the meeting form). */
export function chatController(language: Lang): AssistantController {
  setChatLanguage(language);
  return getController();
}
