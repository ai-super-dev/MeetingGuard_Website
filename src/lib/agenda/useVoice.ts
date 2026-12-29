"use client";

/*
 * Voice in the browser (W4): listening (SpeechRecognition) and reading aloud
 * (speechSynthesis), the website's version of the phone's useVoice. Typing
 * always works; where the browser has no speech recognition (Firefox) the
 * microphone button is simply not shown.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/routes";
import { joinSegments, pickVoice, shouldAutoSend, SPEECH_TAG, VOICE_MAX_SESSION_MS, VOICE_SILENCE_AFTER_SPEECH_MS, VOICE_SILENCE_NO_SPEECH_MS, voiceProblemForError, type VoiceProblem } from "./voiceModel";

/* ---------- Listening ---------- */

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noSubscribe = () => () => {};

/** Whether this browser can listen (Chrome, Edge, Safari; not Firefox). */
export function canListen(): boolean {
  return recognitionCtor() !== null;
}

export type VoiceInput = {
  /** The browser can listen at all (decided after the page loads). */
  supported: boolean;
  listening: boolean;
  /** Starts listening, or stops it (the text then stays for editing). */
  toggle(): void;
  /** Stops without sending anything (leaving the page, closing a panel). */
  cancel(): void;
};

/**
 * One listening session at a time. onTranscript gets the words so far while
 * the user speaks; onFinal gets the whole text when listening ends, with
 * autoSend true only when it ended by itself (a pause, or the 60 s cap).
 */
export function useVoiceInput({
  lang,
  onTranscript,
  onFinal,
  onProblem,
}: {
  lang: Lang;
  onTranscript: (text: string) => void;
  onFinal: (text: string, meta: { autoSend: boolean }) => void;
  onProblem: (problem: VoiceProblem) => void;
}): VoiceInput {
  const supported = useSyncExternalStore(noSubscribe, canListen, () => false);
  const [listening, setListening] = useState(false);
  const session = useRef<{ rec: Recognition; endedByUser: boolean; failed: boolean; silent: boolean; text: string; timers: ReturnType<typeof setTimeout>[] } | null>(null);
  // the latest callbacks, so a session never calls an old render's handlers
  const handlers = useRef({ onTranscript, onFinal, onProblem });
  useEffect(() => {
    handlers.current = { onTranscript, onFinal, onProblem };
  });

  const clearTimers = (s: NonNullable<typeof session.current>) => {
    for (const t of s.timers) clearTimeout(t);
    s.timers = [];
  };

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      handlers.current.onProblem("unavailable");
      return;
    }
    let rec: Recognition;
    try {
      rec = new Ctor();
    } catch {
      handlers.current.onProblem("unavailable");
      return;
    }
    rec.lang = SPEECH_TAG[lang];
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    const s = { rec, endedByUser: false, failed: false, silent: true, text: "", timers: [] as ReturnType<typeof setTimeout>[] };
    session.current = s;
    const finish = () => {
      try {
        rec.stop();
      } catch {}
    };
    // nothing heard at all; and the hard cap on one session
    s.timers.push(setTimeout(() => s.silent && finish(), VOICE_SILENCE_NO_SPEECH_MS), setTimeout(finish, VOICE_MAX_SESSION_MS));
    let pause: ReturnType<typeof setTimeout> | null = null;
    rec.onresult = (event) => {
      let committed = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) committed = joinSegments(committed, r[0].transcript);
        else interim = joinSegments(interim, r[0].transcript);
      }
      s.text = joinSegments(committed, interim);
      if (s.text) s.silent = false;
      handlers.current.onTranscript(s.text);
      // a pause after speech ends the session (and the chat sends what was said)
      if (pause) clearTimeout(pause);
      pause = setTimeout(finish, VOICE_SILENCE_AFTER_SPEECH_MS);
      s.timers.push(pause);
    };
    rec.onerror = (event) => {
      const problem = voiceProblemForError(event.error);
      if (event.error === "aborted") return;
      s.failed = true;
      if (problem) handlers.current.onProblem(problem);
    };
    rec.onend = () => {
      clearTimers(s);
      if (session.current !== s) return;
      session.current = null;
      setListening(false);
      // "nothing heard" is a message, but not a failure the browser reported
      if (s.silent && !s.failed && !s.endedByUser) handlers.current.onProblem("noSpeech");
      if (s.text.trim()) handlers.current.onFinal(s.text, { autoSend: shouldAutoSend(s, s.text) });
    };
    try {
      rec.start();
      setListening(true);
    } catch {
      session.current = null;
      clearTimers(s);
      handlers.current.onProblem("error");
    }
  }, [lang]);

  const toggle = useCallback(() => {
    const s = session.current;
    if (!s) {
      start();
      return;
    }
    s.endedByUser = true;
    try {
      s.rec.stop();
    } catch {}
  }, [start]);

  const cancel = useCallback(() => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    clearTimers(s);
    s.rec.onend = null;
    try {
      s.rec.abort();
    } catch {}
    setListening(false);
  }, []);

  useEffect(() => () => cancel(), [cancel]);

  return { supported, listening, toggle, cancel };
}

/* ---------- Reading aloud ---------- */

let generation = 0;
const noVoiceHinted = new Set<string>();
const speakingListeners = new Set<(speaking: boolean) => void>();
let speakingNow = false;

function setSpeaking(value: boolean) {
  if (speakingNow === value) return;
  speakingNow = value;
  for (const l of speakingListeners) l(value);
}

function synth(): SpeechSynthesis | null {
  return typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
}

/** The browser lists its voices a moment after the page loads. */
function voicesSoon(s: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const now = s.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      s.removeEventListener("voiceschanged", done);
      resolve(s.getVoices());
    };
    s.addEventListener("voiceschanged", done);
    setTimeout(done, 1500);
  });
}

/** Short pieces: Chrome stops reading a long text after about 15 seconds. */
export function speechChunks(text: string, max = 220): string[] {
  // a sentence ends at a mark followed by a space, so "3:00 PM" or "4.5" stays whole
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?;:])\s+/);
  const out: string[] = [];
  let cur = "";
  for (const raw of sentences) {
    const piece = raw.trim();
    if (!piece) continue;
    if (piece.length > max) {
      if (cur) out.push(cur);
      cur = "";
      for (let i = 0; i < piece.length; i += max) out.push(piece.slice(i, i + max));
      continue;
    }
    if (cur && cur.length + piece.length + 1 > max) {
      out.push(cur);
      cur = piece;
    } else cur = cur ? `${cur} ${piece}` : piece;
  }
  if (cur) out.push(cur);
  return out;
}

/** Stops whatever is being read aloud. */
export function stopSpeaking() {
  generation++;
  try {
    synth()?.cancel();
  } catch {}
  setSpeaking(false);
}

/**
 * Reads `text` aloud in the language's own voice. With no voice for the
 * language nothing is read (another language's voice is worse than silence)
 * and onNoVoice fires once per language.
 */
export async function speak(text: string, lang: Lang, options: { onNoVoice?: () => void; onEnd?: () => void } = {}): Promise<void> {
  const s = synth();
  if (!s || !text.trim()) {
    options.onEnd?.();
    return;
  }
  stopSpeaking();
  const mine = generation;
  const choice = pickVoice(await voicesSoon(s), lang);
  if (mine !== generation) return;
  if (choice.available === false) {
    if (!noVoiceHinted.has(lang)) {
      noVoiceHinted.add(lang);
      options.onNoVoice?.();
    }
    options.onEnd?.();
    return;
  }
  const pieces = speechChunks(text);
  setSpeaking(true);
  pieces.forEach((piece, i) => {
    const u = new SpeechSynthesisUtterance(piece);
    u.lang = SPEECH_TAG[lang];
    if (choice.voice) u.voice = choice.voice;
    u.rate = 1;
    u.pitch = 1;
    if (i === pieces.length - 1) {
      const end = () => {
        if (mine !== generation) return;
        setSpeaking(false);
        options.onEnd?.();
      };
      u.onend = end;
      u.onerror = end;
    }
    try {
      s.speak(u);
    } catch {
      setSpeaking(false);
    }
  });
}

/** Text that arrives in pieces (a streamed answer), read aloud sentence by sentence as it comes. */
export type SpokenStream = { push: (piece: string) => void; finish: (final: string) => void; cancel: () => void };

/**
 * As the app's speakStream (A5): every finished sentence is read as soon as it
 * arrives, the rest when the answer is complete. When the final text is not
 * what was being read (the server wrote it differently at the end), the
 * reading stops and the final text is read instead.
 */
export function speakStream(lang: Lang, options: { onEnd?: () => void } = {}): SpokenStream {
  const s = synth();
  stopSpeaking();
  const mine = generation;
  const live = () => mine === generation;
  let buffer = "";
  let said = "";
  let queued = 0;
  let ended = false;
  const settle = () => {
    if (live() && ended && queued === 0) {
      setSpeaking(false);
      options.onEnd?.();
    }
  };
  // the voice is chosen once; sentences wait for it in order
  const voice = s ? voicesSoon(s).then((list) => pickVoice(list, lang)) : Promise.resolve(null);
  let chain: Promise<void> = Promise.resolve();
  const utter = (text: string) => {
    const clean = text.trim();
    if (!clean || !s || !live()) return;
    said = said ? `${said} ${clean}` : clean;
    queued += 1;
    setSpeaking(true);
    chain = chain.then(async () => {
      const choice = await voice;
      if (!live() || !choice || choice.available === false) {
        queued -= 1;
        settle();
        return;
      }
      const pieces = speechChunks(clean);
      let counted = false;
      const done = () => {
        if (counted) return;
        counted = true;
        queued -= 1;
        settle();
      };
      pieces.forEach((piece, i) => {
        const u = new SpeechSynthesisUtterance(piece);
        u.lang = SPEECH_TAG[lang];
        if (choice.voice) u.voice = choice.voice;
        u.rate = 1;
        u.pitch = 1;
        // the last piece of this sentence ends it
        if (i === pieces.length - 1) {
          u.onend = done;
          u.onerror = done;
        }
        try {
          s.speak(u);
        } catch {
          done();
        }
      });
      if (pieces.length === 0) done();
    });
  };
  return {
    push(piece) {
      if (!live()) return;
      buffer += piece;
      // a sentence is finished when its mark is followed by a space (as the app's /[.!?](?=\s)/)
      let at = buffer.search(/[.!?](?=\s)/);
      while (at >= 0) {
        utter(buffer.slice(0, at + 1));
        buffer = buffer.slice(at + 1);
        at = buffer.search(/[.!?](?=\s)/);
      }
    },
    finish(final) {
      if (!live()) return;
      const whole = final.replace(/\s+/g, " ").trim();
      const before = said.replace(/\s+/g, " ").trim();
      if (before && !whole.startsWith(before)) {
        // what was read is not the answer: read the answer instead
        void speak(final, lang, { onEnd: options.onEnd });
        return;
      }
      utter(before ? whole.slice(before.length) : whole);
      buffer = "";
      ended = true;
      settle();
    },
    cancel() {
      if (live()) stopSpeaking();
    },
  };
}

function subscribeSpeaking(listener: () => void) {
  const on = () => listener();
  speakingListeners.add(on);
  return () => {
    speakingListeners.delete(on);
  };
}

/** Whether something is being read aloud now (for "Read aloud" / "Stop talking" buttons). */
export function useSpeaking(): boolean {
  return useSyncExternalStore(subscribeSpeaking, () => speakingNow, () => false);
}

export function canSpeak(): boolean {
  return synth() !== null;
}

const SPOKEN_REPLIES_KEY = "mg-chat-spoken-replies";

const spokenListeners = new Set<() => void>();

function readSpokenSetting(): boolean {
  try {
    return localStorage.getItem(SPOKEN_REPLIES_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribeSpokenSetting(listener: () => void) {
  spokenListeners.add(listener);
  return () => {
    spokenListeners.delete(listener);
  };
}

/** "Spoken replies" on or off, kept in this browser (as the phone keeps it on the phone). Off by default. */
export function useSpokenReplySetting(): [boolean, (value: boolean) => void] {
  const enabled = useSyncExternalStore(subscribeSpokenSetting, readSpokenSetting, () => false);
  const update = useCallback((value: boolean) => {
    try {
      localStorage.setItem(SPOKEN_REPLIES_KEY, value ? "1" : "0");
    } catch {}
    for (const l of spokenListeners) l();
  }, []);
  return [enabled, update];
}

/**
 * Reads each new reply of the assistant aloud while the switch is on. Turning
 * it on never reads the conversation so far; turning it off stops at once.
 */
export function useSpokenReplies({ messages, lang, enabled, onNoVoice }: { messages: readonly { id: string; role: string; content: string }[]; lang: Lang; enabled: boolean; onNoVoice?: () => void }) {
  const seenId = useRef<string | null>(null);
  const wasEnabled = useRef(false);
  const noVoice = useRef(onNoVoice);
  useEffect(() => {
    noVoice.current = onNoVoice;
  });
  useEffect(() => {
    let last: { id: string; content: string } | null = null;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") {
        last = messages[i];
        break;
      }
    }
    if (!enabled) {
      if (wasEnabled.current) stopSpeaking();
      wasEnabled.current = false;
      seenId.current = last?.id ?? null;
      return;
    }
    if (!wasEnabled.current) {
      wasEnabled.current = true;
      seenId.current = last?.id ?? null;
      return;
    }
    if (!last || last.id === seenId.current) return;
    seenId.current = last.id;
    if (last.content.trim()) void speak(last.content, lang, { onNoVoice: () => noVoice.current?.() });
  }, [messages, enabled, lang]);
  useEffect(() => () => stopSpeaking(), []);
}
