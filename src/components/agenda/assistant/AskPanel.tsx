"use client";

import { useState } from "react";
import { AudioLines } from "lucide-react";
import { useAs } from "@/lib/agenda/assistantI18n";
import { formatWhen, isActionIntent, isStreamUnavailable, matters, matterStreams, ANSWER_CHARS, type AskReply, type Lang, type MatterDraft, type Slot } from "@/lib/agenda/matters";
import { Button, useToast } from "../ui";
import { Note, TextBox, useRunner } from "./shared";
import { useMatterVoice, VoiceButtons } from "./voice";

type Busy = "ask" | "brief" | "act" | "confirmChange" | "move" | "letThemKnow";

/**
 * Ask the assistant (A6), typed or spoken (W4, as the app's AskPanel). On the
 * assistant's home it covers every running matter; on a matter page, that one.
 * A spoken question is sent when the owner pauses, and its answer is read
 * aloud (this computer's voice, or the natural voice when that is on).
 *
 * - The words go to matterStream (A5): the answer is shown, and read aloud
 *   after a spoken question, while it is written. A stream that cannot start
 *   asks matterAsk for the whole answer instead, as the app does.
 * - "Brief me" on a matter page: the briefing streams and is always read aloud.
 * - A status answer is shown. Words that are not
 *   about the matters get one plain sentence saying so (the server answers
 *   them with no text).
 * - An action (pause, resume, cancel, change, move the meeting, write to them,
 *   a new matter) is never done by the server: the panel shows its question
 *   with Yes and Not now.
 * - A change is drafted (matterChange), its read-back shown, and applied only
 *   on Yes with its hash. When it touches what the contact was told, the panel
 *   offers to let them know (an email card, never sent by itself).
 *
 * The same words may go on to matterChange, matterMove or matterMessage, which
 * accept ANSWER_CHARS, so the box takes no more than that.
 */
export function AskPanel({
  lang,
  zone,
  matterId,
  contactName,
  onChanged,
  onNewMatter,
}: {
  lang: Lang;
  zone: string;
  matterId?: string;
  contactName?: string;
  onChanged: () => void;
  onNewMatter?: (text: string) => void;
}) {
  const t = useAs();
  const toast = useToast();
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [reply, setReply] = useState<AskReply | null>(null);
  const [change, setChange] = useState<MatterDraft | null>(null);
  const [changeWords, setChangeWords] = useState("");
  const [move, setMove] = useState<{ matterId: string; slot: Slot; free: boolean } | null>(null);
  const [letThem, setLetThem] = useState<{ matterId: string; words: string } | null>(null);
  const { busy, run } = useRunner<Busy>();
  // the last question was spoken: its answers are read aloud too
  const [spokenMode, setSpokenMode] = useState(false);
  const [natural, setNatural] = useState(false);
  // the answer or briefing while it is written
  const [live, setLive] = useState("");
  const voice = useMatterVoice({
    lang,
    typed: () => question,
    onTranscript: setQuestion,
    onFinal: (text, autoSend) => {
      setQuestion(text);
      if (autoSend && busy === null) void (answering ? answerChange(text, true) : ask(text, true));
    },
  });
  const say = (text: string, spoken: boolean) => {
    if (spoken) void voice.say(text, { natural, ...(matterId ? { matterId } : {}) });
  };

  const clear = () => {
    setReply(null);
    setChange(null);
    setMove(null);
    setLetThem(null);
  };

  const ask = (text: string = question, spoken = false) =>
    run("ask", async () => {
      const words = text.trim();
      if (!words) return;
      voice.stopSpeaking();
      clear();
      setSpokenMode(spoken);
      // a spoken question: the device voice starts at the first sentence (the natural voice waits for the whole answer)
      const streaming = spoken && !natural ? voice.sayStream() : null;
      setLive("");
      try {
        let answer: AskReply;
        try {
          answer = await matterStreams.ask(words, lang, zone, matterId, (piece) => {
            setLive((current) => current + piece);
            streaming?.push(piece);
          });
        } catch (error) {
          // a stream that could not start: the same question, answered whole
          if (!isStreamUnavailable(error)) throw error;
          answer = await matters.ask(words, lang, matterId);
        }
        // not about the matters: the server sends no text, the panel says it in one sentence
        const shown = answer.intent === "other" ? { ...answer, answer: t.ask.other } : answer;
        setReply(shown);
        setAsked(words);
        setQuestion("");
        if (streaming) streaming.finish(shown.answer);
        else say(shown.answer, spoken);
      } catch (error) {
        streaming?.cancel();
        throw error;
      } finally {
        setLive("");
      }
    });

  /** A5: "Brief me" on a matter page: the briefing streams and is read aloud as it arrives. */
  const brief = () =>
    run("brief", async () => {
      if (!matterId) return;
      voice.stopSpeaking();
      clear();
      const streaming = natural ? null : voice.sayStream();
      setLive("");
      try {
        const briefing = await matterStreams.briefing(lang, matterId, zone, (piece) => {
          setLive((current) => current + piece);
          streaming?.push(piece);
        });
        setReply({ intent: "briefing", matterId, title: briefing.title, answer: briefing.text });
        if (streaming) streaming.finish(briefing.text);
        else say(briefing.text, true);
      } catch (error) {
        streaming?.cancel();
        throw error;
      } finally {
        setLive("");
      }
    });

  const answerChange = (text: string = question, spoken = spokenMode) =>
    run("act", async () => {
      if (!change || !text.trim()) return;
      voice.stopSpeaking();
      const drafted = await matters.change(change.matterId, text);
      setChange(drafted);
      setChangeWords((before) => `${before}\n${text.trim()}`.trim());
      setQuestion("");
      say(drafted.draftHash ? drafted.readBack : drafted.questions.join(" "), spoken);
    });

  /** The owner's words become an email card (or a question back). */
  const writeToThem = async (id: string, words: string, title: string | null) => {
    const written = await matters.message(id, words);
    if (written.id) {
      setReply(null);
      toast(t.contact.written);
      onChanged();
    } else {
      setReply({ intent: "status", matterId: id, title, answer: written.question ?? "" });
    }
  };

  const act = () =>
    run("act", async () => {
      if (!reply) return;
      voice.stopSpeaking();
      if (reply.intent === "new_matter") {
        setReply(null);
        onNewMatter?.(asked);
        return;
      }
      const id = reply.matterId;
      if (!id) return;
      if (reply.intent === "pause" || reply.intent === "resume") {
        await matters.setStatus(id, reply.intent);
        toast(t.ask.done[reply.intent]);
        setReply(null);
        onChanged();
      } else if (reply.intent === "cancel") {
        await matters.cancel(id);
        toast(t.ask.done.cancel);
        setReply(null);
        onChanged();
      } else if (reply.intent === "change") {
        const drafted = await matters.change(id, asked);
        setReply(null);
        setChange(drafted);
        setChangeWords(asked);
        say(drafted.draftHash ? drafted.readBack : drafted.questions.join(" "), spokenMode);
      } else if (reply.intent === "move_meeting") {
        const read = await matters.readNewTime(id, asked);
        if (read.slot) {
          setReply(null);
          setMove({ matterId: id, slot: read.slot, free: read.free });
        } else {
          setReply({ ...reply, intent: "status", answer: read.question ?? "" });
        }
      } else if (reply.intent === "message") {
        await writeToThem(id, asked, reply.title);
      }
    });

  const confirmChange = () =>
    run("confirmChange", async () => {
      if (!change?.draftHash) return;
      const applied = await matters.confirmChange(change.matterId, change.draftHash);
      toast(t.ask.done.change);
      setChange(null);
      if (applied.letThemKnow) setLetThem({ matterId: change.matterId, words: changeWords });
      onChanged();
    });

  const confirmMove = () =>
    run("move", async () => {
      if (!move) return;
      const moved = await matters.moveMeeting(move.matterId, move.slot.start);
      setMove(null);
      if (moved.moved) {
        toast(t.move.moved);
        onChanged();
      } else if (moved.question) {
        setReply({ intent: "status", matterId: move.matterId, title: null, answer: moved.question });
      }
    });

  const letThemKnow = () =>
    run("letThemKnow", async () => {
      if (!letThem) return;
      const target = letThem;
      setLetThem(null);
      await writeToThem(target.matterId, `${t.letThemKnow.instruction} ${target.words}`.slice(0, ANSWER_CHARS), null);
    });

  const answering = !!change && !change.draftHash;
  // "a new matter" can only be prepared where the page can open it (the caller passes onNewMatter)
  const action = reply && isActionIntent(reply.intent) && (reply.intent !== "new_matter" || !!onNewMatter) ? reply.intent : null;
  const box = "mt-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5";

  return (
    <div>
      <TextBox
        label={matterId ? t.ask.labelMatter : t.ask.labelAll}
        placeholder={t.ask.placeholder}
        value={question}
        onChange={setQuestion}
        max={ANSWER_CHARS}
        rows={2}
        onSubmit={() => void (answering ? answerChange() : ask())}
        disabled={busy !== null}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={() => void (answering ? answerChange() : ask())} busy={busy === "ask" || (answering && busy === "act")} disabled={busy !== null || !question.trim() || voice.listening}>
          {t.ask.send}
        </Button>
        {matterId && (
          <Button onClick={() => void brief()} busy={busy === "brief"} disabled={busy !== null || voice.listening} data-matter-brief>
            <AudioLines className="h-4 w-4" aria-hidden />
            {t.ask.brief}
          </Button>
        )}
        <VoiceButtons voice={voice} disabled={busy !== null} />
        {/* answers are read aloud after a spoken question or a briefing, so the switch shows where the browser listens or a briefing can be asked */}
        {(voice.supported || !!matterId) && (
          <label className="ml-auto inline-flex cursor-pointer items-center gap-2 text-[0.8rem] text-white/60">
            <input type="checkbox" checked={natural} onChange={(e) => setNatural(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" data-matter-natural />
            {t.voice.natural}
          </label>
        )}
      </div>

      {/* always in the page, so a screen reader announces the answer when it arrives */}
      <div aria-live="polite">
        {live.trim() && (
          <div className={box} data-matter-live>
            <p className="text-[0.9rem] leading-relaxed whitespace-pre-wrap text-white/80">{live}</p>
          </div>
        )}
        {!live.trim() && reply && (reply.answer.trim() || action) && (
          <div className={box} data-matter-answer>
            {reply.answer.trim() && <p className="text-[0.9rem] leading-relaxed whitespace-pre-wrap">{reply.answer}</p>}
            {action && (
              <div className={`flex flex-wrap gap-2 ${reply.answer.trim() ? "mt-3" : ""}`}>
                <Button variant="primary" onClick={() => void act()} busy={busy === "act"} disabled={busy !== null}>
                  {t.ask.yes[action] ?? t.ask.send}
                </Button>
                <Button onClick={() => setReply(null)} disabled={busy !== null}>
                  {t.ask.notNow}
                </Button>
              </div>
            )}
          </div>
        )}

        {move && (
          <div className={box}>
            <p className="text-[0.95rem] font-semibold">{t.move.newTime(formatWhen(move.slot.start, lang, zone))}</p>
            <p className="mt-1 text-[0.84rem] text-white/60">{move.free ? t.move.free : t.move.busy}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void confirmMove()} busy={busy === "move"} disabled={busy !== null}>
                {t.move.apply}
              </Button>
              <Button onClick={() => setMove(null)} disabled={busy !== null}>
                {t.ask.notNow}
              </Button>
            </div>
          </div>
        )}

        {letThem && (
          <div className={box}>
            <p className="text-[0.9rem] leading-relaxed">{t.letThemKnow.question(contactName?.trim() || null)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void letThemKnow()} busy={busy === "letThemKnow"} disabled={busy !== null}>
                {t.letThemKnow.yes}
              </Button>
              <Button onClick={() => setLetThem(null)} disabled={busy !== null}>
                {t.ask.notNow}
              </Button>
            </div>
          </div>
        )}

        {change && (
          <div className={box}>
            {change.questions.length > 0 && (
              <ul className="mb-2 list-disc space-y-1 pl-5 text-[0.9rem]">
                {change.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            )}
            {change.draftHash ? (
              <>
                <p className="text-[0.95rem] font-semibold">{t.ask.changeTitle}</p>
                <p className="mt-1.5 text-[0.9rem] leading-relaxed whitespace-pre-wrap text-white/85">{change.readBack}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => void confirmChange()} busy={busy === "confirmChange"} disabled={busy !== null}>
                    {t.ask.confirmChange}
                  </Button>
                  <Button onClick={() => setChange(null)} disabled={busy !== null}>
                    {t.ask.notNow}
                  </Button>
                </div>
              </>
            ) : (
              <Note className="mt-1">{t.ask.answerChange}</Note>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
