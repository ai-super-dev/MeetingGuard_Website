"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Square, VolumeX } from "lucide-react";
import { chatT } from "@/lib/agenda/ai/chatI18n";
import { useAs } from "@/lib/agenda/assistantI18n";
import { matters, type Lang } from "@/lib/agenda/matters";
import { addSpoken, spokenAddresses } from "@/lib/agenda/matterVoice";
import { speak, speakStream, stopSpeaking, useSpeaking, useVoiceInput, type SpokenStream } from "@/lib/agenda/useVoice";
import { useToast } from "../ui";

/**
 * Voice in Requests (W4), as the app's useMatterVoice: dictation adds to what
 * was typed (spoken email addresses written as addresses), answers can be
 * read aloud (this computer's voice, or the natural voice from the server) and
 * stopped. The microphone is off while an answer is read, so the speakers
 * never write the assistant's own words into the box.
 */
export function useMatterVoice({ lang, typed, onTranscript, onFinal }: { lang: Lang; typed: () => string; onTranscript: (text: string) => void; onFinal: (text: string, autoSend: boolean) => void }) {
  const t = useAs();
  const toast = useToast();
  const base = useRef("");
  const deviceSpeaking = useSpeaking();
  const [playing, setPlaying] = useState(false);
  const audio = useRef<{ el: HTMLAudioElement; url: string } | null>(null);

  const stopAudio = useCallback(() => {
    const a = audio.current;
    audio.current = null;
    if (a) {
      a.el.pause();
      URL.revokeObjectURL(a.url);
    }
    setPlaying(false);
  }, []);
  const stopAll = useCallback(() => {
    stopSpeaking();
    stopAudio();
  }, [stopAudio]);

  const input = useVoiceInput({
    lang,
    onTranscript: (heard) => onTranscript(addSpoken(base.current, spokenAddresses(heard))),
    onFinal: (heard, meta) => onFinal(addSpoken(base.current, spokenAddresses(heard)), meta.autoSend),
    onProblem: (problem) => toast(chatT(lang, `ai:voice.${problem}`), { tone: problem === "noSpeech" ? "ok" : "error" }),
  });

  const toggleMic = () => {
    if (!input.listening) {
      stopAll();
      base.current = typed();
    }
    input.toggle();
  };

  /** Reads an answer aloud; `natural` asks the server's voice first and falls back to this computer's. */
  const say = async (text: string, options: { natural?: boolean; matterId?: string } = {}) => {
    if (!text.trim()) return;
    stopAll();
    if (options.natural) {
      try {
        const { audioBase64 } = await matters.speak(text, lang, options.matterId);
        const bytes = Uint8Array.from(atob(audioBase64), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
        const el = new Audio(url);
        const mine = { el, url };
        audio.current = mine;
        el.onended = () => {
          if (audio.current === mine) stopAudio();
        };
        setPlaying(true);
        await el.play();
        return;
      } catch {
        stopAudio();
        toast(t.voice.naturalFailed);
      }
    }
    void speak(text, lang);
  };

  /**
   * A streamed answer read sentence by sentence as it arrives (this computer's
   * voice; the natural voice waits for the whole answer, as in the app).
   */
  const sayStream = (): SpokenStream => {
    stopAll();
    // never listen while speaking: the speakers would reach the microphone
    if (input.listening) input.cancel();
    return speakStream(lang);
  };

  useEffect(() => () => stopAll(), [stopAll]);

  return { supported: input.supported, listening: input.listening, speaking: deviceSpeaking || playing, toggleMic, say, sayStream, stopSpeaking: stopAll };
}

/** "Speak" / "Stop listening", and "Stop talking" while an answer is read. */
export function VoiceButtons({ voice, disabled }: { voice: ReturnType<typeof useMatterVoice>; disabled?: boolean }) {
  const t = useAs();
  return (
    <>
      {voice.supported && (
        <button
          type="button"
          onClick={voice.toggleMic}
          disabled={disabled && !voice.listening}
          aria-pressed={voice.listening}
          className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[0.86rem] font-medium transition-colors disabled:opacity-40 ${voice.listening ? "border-accent bg-accent text-white" : "border-white/15 text-white/80 hover:border-white/30 hover:text-white"}`}
          data-matter-mic
        >
          {voice.listening ? <Square className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
          {voice.listening ? t.voice.stopListening : t.voice.speak}
        </button>
      )}
      {voice.speaking && (
        <button type="button" onClick={voice.stopSpeaking} className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-[0.86rem] font-medium text-white/80 hover:border-white/30 hover:text-white" data-matter-stop-talking>
          <VolumeX className="h-4 w-4" aria-hidden />
          {t.voice.stop}
        </button>
      )}
    </>
  );
}
