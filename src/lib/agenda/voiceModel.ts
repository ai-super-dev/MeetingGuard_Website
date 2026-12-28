/*
 * Voice on the website (W4): the pure rules of the phone's voice input
 * (src/screens/assistant/voiceModel.ts in the app), for English and Spanish.
 * Listening runs in the browser (SpeechRecognition in Chrome and Edge, partly
 * in Safari); nothing here touches the browser, so it is easy to test.
 */
import type { Lang } from "@/lib/routes";

/** Something to tell the user about voice input (key under ai:voice.*). */
export type VoiceProblem = "denied" | "noSpeech" | "unavailable" | "languageUnavailable" | "error";

/** The speech language of each page language (the same tags as the alert readout). */
export const SPEECH_TAG: Record<Lang, string> = { en: "en-US", es: "es-ES" };

/** Pause allowed between words once something was heard; then listening ends (and the chat sends). */
export const VOICE_SILENCE_AFTER_SPEECH_MS = 3000;
/** Give up when nothing was heard at all. */
export const VOICE_SILENCE_NO_SPEECH_MS = 8000;
/** Hard cap on one listening session. */
export const VOICE_MAX_SESSION_MS = 60_000;

/** The feedback for a recognition error code; null = stay silent (the user stopped it). */
export function voiceProblemForError(code: string): VoiceProblem | null {
  switch (code) {
    case "aborted":
      return null;
    case "not-allowed":
    case "service-not-allowed":
      return "denied";
    case "no-speech":
      return "noSpeech";
    case "language-not-supported":
      return "languageUnavailable";
    case "audio-capture":
      return "unavailable";
    default:
      return "error";
  }
}

/**
 * A final transcript is sent by itself only when listening ended on its own
 * (a pause) with usable text. Stopping with the microphone button keeps the
 * text in the box for editing, and a failed session never sends what was heard.
 */
export function shouldAutoSend(state: { endedByUser: boolean; failed: boolean }, text: string): boolean {
  return !state.endedByUser && !state.failed && text.trim().length > 0;
}

/** Joins finished pieces of speech with single spaces. */
export function joinSegments(committed: string, segment: string): string {
  const head = committed.trim();
  const tail = segment.trim();
  if (head === "") return tail;
  if (tail === "") return head;
  return `${head} ${tail}`;
}

/*
 * Spoken "yes" / "no" while cards wait. Only whole short answers count: "yes,
 * confirm" confirms, but "yes but move it to 5pm" is an ordinary message, so a
 * spoken reply never runs something the user did not clearly approve.
 */
const CONFIRM_PHRASES: Record<Lang, readonly string[]> = {
  en: [
    "yes", "yes confirm", "yes please", "yes do it", "yes thats right", "yes that is right",
    "yeah", "yeah thats right", "yeah that is right", "yep", "sure", "correct", "exactly",
    "perfect", "thats right", "that is right", "confirm", "confirmed", "confirm it", "ok",
    "okay", "go ahead", "do it", "sounds good", "create it", "book it", "save it",
  ],
  es: [
    "si", "sí", "si confirma", "sí confirma", "si confirmo", "sí confirmo", "si claro",
    "sí claro", "claro", "correcto", "exacto", "perfecto", "asi es", "así es", "eso es",
    "esta bien", "está bien", "confirma", "confirmo", "confirmar", "confirmalo", "confírmalo",
    "vale", "ok", "de acuerdo", "adelante", "hazlo", "crealo", "créalo",
  ],
};
const CANCEL_PHRASES: Record<Lang, readonly string[]> = {
  en: [
    "no", "nope", "no cancel", "no thanks", "no dont", "dont", "cancel", "cancel it",
    "cancel that", "dismiss", "dismiss it", "stop", "never mind", "forget it", "not now",
  ],
  es: [
    "no", "no cancela", "no gracias", "mejor no", "ahora no", "no lo hagas", "cancela",
    "cancelalo", "cancélalo", "cancelar", "descartar", "descarta", "olvidalo", "olvídalo",
    "dejalo", "déjalo", "para",
  ],
};
const CONFIRM_STRONG: Record<Lang, readonly string[]> = {
  en: ["yes", "yeah", "yep", "confirm", "confirmed", "ok", "okay", "sure", "correct", "exactly", "perfect"],
  es: ["si", "sí", "confirma", "confirmo", "confirmar", "confirmalo", "confírmalo", "vale", "ok", "claro", "correcto", "exacto", "perfecto"],
};
const CANCEL_STRONG: Record<Lang, readonly string[]> = {
  en: ["no", "nope", "cancel", "dismiss", "stop", "dont"],
  es: ["no", "cancela", "cancelar", "cancelalo", "cancélalo", "descarta", "descartar", "olvidalo", "olvídalo"],
};
const FILLER_WORDS: Record<Lang, readonly string[]> = {
  en: ["i", "it", "that", "is", "im", "please", "now", "the", "this", "one", "all", "them", "both", "do", "lets", "thanks"],
  es: ["lo", "la", "los", "las", "yo", "que", "es", "esta", "está", "bien", "asi", "así", "eso", "por", "favor", "ahora", "todo", "todos", "de", "acuerdo", "gracias"],
};
const MAX_COMMAND_WORDS = 5;

export type VoiceCommand = "confirm" | "cancel";

/** The spoken command a final transcript amounts to while cards wait, or null for an ordinary message. */
export function voiceCommand(text: string, lang: Lang): VoiceCommand | null {
  const normalized = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[.,!?¡¿;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (normalized === "") return null;
  if (CONFIRM_PHRASES[lang].includes(normalized)) return "confirm";
  if (CANCEL_PHRASES[lang].includes(normalized)) return "cancel";
  const words = normalized.split(" ");
  if (words.length > MAX_COMMAND_WORDS) return null;
  const confirmStrong = words.some((w) => CONFIRM_STRONG[lang].includes(w));
  const cancelStrong = words.some((w) => CANCEL_STRONG[lang].includes(w));
  if (confirmStrong === cancelStrong) return null;
  const known = words.every((w) => FILLER_WORDS[lang].includes(w) || CONFIRM_STRONG[lang].includes(w) || CANCEL_STRONG[lang].includes(w));
  if (!known) return null;
  return confirmStrong ? "confirm" : "cancel";
}

export type VoiceRoute = { kind: "edit"; text: string } | { kind: "command"; command: VoiceCommand } | { kind: "send"; text: string };

/**
 * What a finished dictation in the chat does: "edit" keeps the text in the box
 * (stopped by the user, or the assistant is busy); "command" only with cards
 * waiting and a clear yes or no; "send" for everything else.
 */
export function routeFinalTranscript(input: { text: string; sendable: string | null; autoSend: boolean; hasPending: boolean; lang: Lang }): VoiceRoute {
  if (!input.autoSend || input.sendable === null) return { kind: "edit", text: input.text };
  if (input.hasPending) {
    const command = voiceCommand(input.sendable, input.lang);
    if (command !== null) return { kind: "command", command };
  }
  return { kind: "send", text: input.sendable };
}

/** The voice to read text aloud in: the exact language first, then the same language in another region; null = none. */
export function pickVoice<V extends { lang: string; localService?: boolean }>(voices: readonly V[], lang: Lang): { available: boolean | null; voice: V | null } {
  if (voices.length === 0) return { available: null, voice: null };
  const tag = SPEECH_TAG[lang].toLowerCase();
  const norm = (v: V) => v.lang.replace("_", "-").toLowerCase();
  const exact = voices.filter((v) => norm(v) === tag);
  const same = exact.length > 0 ? exact : voices.filter((v) => norm(v).split("-")[0] === lang);
  if (same.length === 0) return { available: false, voice: null };
  return { available: true, voice: same[0] };
}
