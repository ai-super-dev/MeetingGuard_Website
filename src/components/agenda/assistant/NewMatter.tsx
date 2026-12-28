"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Send, X } from "lucide-react";
import { useAs } from "@/lib/agenda/assistantI18n";
import { ANSWER_CHARS, matters, REQUEST_CHARS, type ConfirmResult, type Lang, type MatterDraft } from "@/lib/agenda/matters";
import { Button, IconButton } from "../ui";
import { EmailView, Note, Panel, TextBox, useRunner } from "./shared";
import { useMatterVoice, VoiceButtons } from "./voice";

type Done = { kind: "sent" } | { kind: "sending" } | { kind: "not_sent" } | { kind: "unknown"; inactiveRecipient: boolean } | { kind: "cancelled" };

const doneFor = (r: ConfirmResult): Done =>
  r.outcome === "sent" ? { kind: "sent" } : r.outcome === "sending" ? { kind: "sending" } : r.outcome === "failed" ? { kind: "not_sent" } : { kind: "unknown", inactiveRecipient: r.inactiveRecipient };

/** Who wrote a forwarded email: "Name <address>", or whichever of the two the forward names. */
const forwardedFrom = (f: NonNullable<MatterDraft["forwarded"]>) => (f.fromName && f.fromEmail ? `${f.fromName} <${f.fromEmail}>` : (f.fromName ?? f.fromEmail ?? ""));

/**
 * Hand over a new matter by typing (A6), the same steps as in the app:
 * 1. matterDraft with the owner's words; the assistant asks what it needs (matterRevise).
 * 2. It reads back what it will do and shows the first email exactly as it goes out.
 * 3. "Confirm and send" sends that draft's hash (matterConfirm). The server sends
 *    only that version, and only once: a second confirm (a double click, or the
 *    app at the same time) answers how the first one went.
 * A7: a reply to a watched email starts at step 2 with the draft the server
 * made from it (initialDraft); closing keeps that draft for later.
 * W4: the request and the answers can be spoken; a spoken request is drafted
 * when the owner pauses (source "voice") and the read-back is said aloud.
 */
export function NewMatter({
  lang,
  zone,
  initialText = "",
  initialDraft = null,
  onOpen,
  onClose,
}: {
  lang: Lang;
  zone: string;
  initialText?: string;
  initialDraft?: MatterDraft | null;
  onOpen: (matterId: string) => void;
  onClose: () => void;
}) {
  const t = useAs();
  const [request, setRequest] = useState(initialText);
  const [answer, setAnswer] = useState("");
  const [draft, setDraft] = useState<MatterDraft | null>(initialDraft);
  const [done, setDone] = useState<Done | null>(null);
  const { busy, run } = useRunner<"prepare" | "answer" | "confirm" | "cancel">();
  const top = useRef<HTMLDivElement>(null);

  // each new step starts at its top
  useEffect(() => {
    top.current?.scrollIntoView({ block: "nearest" });
  }, [draft?.draftHash, done]);

  const voice = useMatterVoice({
    lang,
    typed: () => (draft ? answer : request),
    onTranscript: (text) => (draft ? setAnswer(text) : setRequest(text)),
    onFinal: (text, autoSend) => {
      if (draft) {
        setAnswer(text);
        if (autoSend && busy === null) void sendAnswer(text, true);
      } else {
        setRequest(text);
        if (autoSend && busy === null) void prepare(text, "voice");
      }
    },
  });
  // the draft said aloud after a spoken request or answer: its read-back, or its first question
  const sayDraft = (next: MatterDraft, aloud: boolean) => {
    if (aloud) void voice.say(next.draftHash ? next.readBack : (next.questions[0] ?? ""));
  };

  const prepare = (text: string = request, source: "text" | "voice" = "text") =>
    run("prepare", async () => {
      if (!text.trim()) return;
      voice.stopSpeaking();
      const next = await matters.draft(text, lang, zone, source);
      setDraft(next);
      setAnswer("");
      sayDraft(next, source === "voice");
    });

  const sendAnswer = (text: string = answer, spoken = false) =>
    run("answer", async () => {
      if (!draft || !text.trim()) return;
      voice.stopSpeaking();
      const next = await matters.revise(draft.matterId, text);
      setDraft(next);
      setAnswer("");
      sayDraft(next, spoken);
    });

  const confirm = () =>
    run("confirm", async () => {
      if (!draft?.draftHash) return;
      voice.stopSpeaking();
      setDone(doneFor(await matters.confirm(draft.matterId, draft.draftHash)));
    });

  const cancel = () =>
    run("cancel", async () => {
      if (!draft) return;
      await matters.cancel(draft.matterId);
      setDone({ kind: "cancelled" });
    });

  // words handed over from "Ask the assistant" are drafted at once
  const started = useRef(false);
  useEffect(() => {
    if (!initialText || started.current) return;
    started.current = true;
    void prepare(initialText);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, with the words handed over
  }, []);

  const startOver = () => {
    voice.stopSpeaking();
    setDraft(null);
    setDone(null);
    setRequest("");
    setAnswer("");
  };

  const close = (
    <IconButton label={t.page.back} onClick={onClose} disabled={busy !== null}>
      <X className="h-4 w-4" />
    </IconButton>
  );

  if (done && draft) {
    return (
      <div ref={top}>
        <Panel title={draft.title} extra={close}>
          <div className="space-y-3">
            {done.kind === "sent" && <Note tone="ok">{t.result.sent}</Note>}
            {done.kind === "cancelled" && <Note>{t.result.cancelled}</Note>}
            {done.kind === "not_sent" && <Note tone="warning">{t.result.notSent}</Note>}
            {done.kind === "sending" && <Note>{t.result.sending}</Note>}
            {/* no retry: it may have gone out, and it is never sent twice */}
            {done.kind === "unknown" && <Note tone="warning">{draft.firstEmail?.cc.length && !done.inactiveRecipient ? t.result.unknown : t.result.unknownNoCopy}</Note>}
            <div className="flex flex-wrap gap-2">
              {done.kind === "not_sent" && (
                <Button variant="primary" onClick={() => void confirm()} busy={busy === "confirm"} disabled={busy !== null}>
                  {t.result.retry}
                </Button>
              )}
              {done.kind === "sending" && (
                <Button variant="primary" onClick={() => void confirm()} busy={busy === "confirm"} disabled={busy !== null}>
                  {t.result.checkAgain}
                </Button>
              )}
              {done.kind !== "cancelled" && (
                <Button variant="detail" onClick={() => onOpen(draft.matterId)} disabled={busy !== null}>
                  {t.openMatter}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              )}
              <Button onClick={startOver} disabled={busy !== null}>
                {t.newMatter}
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    );
  }

  if (!draft) {
    return (
      <div ref={top}>
        <Panel title={t.home.newTitle} extra={close}>
          <p className="mb-4 text-[0.86rem] text-white/60">{t.home.newHint}</p>
          <TextBox label={t.request.label} placeholder={t.request.placeholder} value={request} onChange={setRequest} max={REQUEST_CHARS} rows={6} onSubmit={() => void prepare()} disabled={busy !== null} />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="meeting" onClick={() => void prepare()} busy={busy === "prepare"} disabled={busy !== null || !request.trim() || voice.listening}>
              <Send className="h-4 w-4" aria-hidden />
              {t.prepare}
            </Button>
            <VoiceButtons voice={voice} disabled={busy !== null} />
            <span className="text-[0.78rem] text-white/45">{t.confirmHint}</span>
          </div>
        </Panel>
      </div>
    );
  }

  const ready = !!(draft.firstEmail && draft.draftHash);
  return (
    <div ref={top} className="space-y-4">
      <Panel title={draft.title} extra={close}>
        {/* "Watch a thread": the email this draft answers, so the owner sees what is answered before confirming */}
        {draft.forwarded && (
          <div className="mb-4">
            <h3 className="mb-2 text-[0.95rem] font-semibold">{t.watch.theirEmail}</h3>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
              <p className="text-[0.8rem] [overflow-wrap:anywhere] text-white/55">
                {t.email.from}: {forwardedFrom(draft.forwarded) || t.watch.unknownSender}
              </p>
              <p className="mt-2 text-[0.9rem] font-medium [overflow-wrap:anywhere]">
                {t.email.subject}: {draft.forwarded.subject || t.watch.noSubject}
              </p>
              <p className="mt-2 max-h-72 overflow-y-auto text-[0.88rem] leading-relaxed break-words whitespace-pre-wrap text-white/80">{draft.forwarded.text}</p>
            </div>
          </div>
        )}
        {draft.questions.length > 0 && (
          <div>
            <h3 className="text-[0.95rem] font-semibold">{t.questions.title}</h3>
            <ul className="mt-2 mb-4 list-disc space-y-1.5 pl-5 text-[0.9rem] text-white/85">
              {draft.questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <TextBox label={t.questions.answerLabel} value={answer} onChange={setAnswer} max={ANSWER_CHARS} onSubmit={() => void sendAnswer()} disabled={busy !== null} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={() => void sendAnswer()} busy={busy === "answer"} disabled={busy !== null || !answer.trim() || voice.listening}>
                {t.questions.send}
              </Button>
              <VoiceButtons voice={voice} disabled={busy !== null} />
            </div>
          </div>
        )}
        {ready && draft.firstEmail && (
          <div className="space-y-4">
            <div>
              <h3 className="text-[0.95rem] font-semibold">{t.readBack.title}</h3>
              <p className="mt-2 text-[0.9rem] leading-relaxed whitespace-pre-wrap text-white/85">{draft.readBack}</p>
            </div>
            <div>
              <h3 className="mb-2 text-[0.95rem] font-semibold">{t.email.title}</h3>
              <EmailView from={draft.firstEmail.from} to={draft.firstEmail.to} cc={draft.firstEmail.cc} subject={draft.firstEmail.subject} text={draft.firstEmail.text} />
            </div>
            <Button variant="meeting" className="h-11 px-6" onClick={() => void confirm()} busy={busy === "confirm"} disabled={busy !== null}>
              <Send className="h-4 w-4" aria-hidden />
              {t.confirm}
            </Button>
            <div className="border-t border-white/[0.06] pt-4">
              <TextBox label={t.change.label} value={answer} onChange={setAnswer} max={ANSWER_CHARS} onSubmit={() => void sendAnswer()} disabled={busy !== null} />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button onClick={() => void sendAnswer()} busy={busy === "answer"} disabled={busy !== null || !answer.trim() || voice.listening}>
                  {t.change.send}
                </Button>
                {draft.questions.length === 0 && <VoiceButtons voice={voice} disabled={busy !== null} />}
              </div>
            </div>
          </div>
        )}
      </Panel>
      <Button variant="ghost" className="text-accent-soft! hover:bg-accent/10!" onClick={() => void cancel()} busy={busy === "cancel"} disabled={busy !== null}>
        {t.cancel}
      </Button>
    </div>
  );
}
