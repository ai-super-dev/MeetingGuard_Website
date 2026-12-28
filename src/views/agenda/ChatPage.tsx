"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUp, CalendarCheck, ClipboardCheck, Mic, Sparkles, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { AgendaFrame } from "@/components/agenda/Frame";
import { ActionCard, type ChatRecords } from "@/components/agenda/chat/ActionCard";
import { Button, Dialog, IconButton, Spinner, inputClass, useToast } from "@/components/agenda/ui";
import { onChatCopied, useChat } from "@/lib/agenda/ai";
import { takeHandoff } from "@/lib/agenda/ai/handoff";
import { chatParams, takeNotificationClick } from "@/lib/agenda/ai/followUpLink";
import { followUpEntry } from "@/lib/agenda/ai/ids";
import { AI_LIMITS, PLAN_AI_LIMITS, isMutatingAction } from "@/lib/agenda/ai/contract";
import { selectPendingActionIds } from "@/lib/agenda/ai/conversation";
import { describeAssistantError, describeResult, describeUsage } from "@/lib/agenda/ai/presentation";
import type { ChatMessage, ProposedActionState } from "@/lib/agenda/ai/types";
import { AI_THREAD_SYNC, LIVE, MATTERS_ENABLED } from "@/lib/agenda/config";
import { useNow } from "@/lib/agenda/hooks";
import { findOccurrence } from "@/lib/agenda/recurrence";
import { speak, useSpokenReplies, useSpokenReplySetting, useVoiceInput } from "@/lib/agenda/useVoice";
import { routeFinalTranscript } from "@/lib/agenda/voiceModel";
import { useA } from "@/lib/agenda/i18n";
import { effectivePlan } from "@/lib/agenda/plans";
import { useAgenda } from "@/lib/agenda/store";
import { useHref, useLang } from "@/lib/language";

/*
 * The AI chat (W3): the phone's assistant on a computer, the same
 * conversation as in the app. It creates, changes and deletes meetings, tasks
 * and notes, several at once; every change is a card that saves nothing until
 * Confirm (a note is saved at once with Undo, as on the phone). It uses the
 * same monthly AI actions as the phone. A message may also go on to Requests.
 */

export function ChatPage() {
  const a = useA();
  return (
    <AgendaFrame title={a.nav.chat}>
      {/* the link's ?debrief= / ?followup= is read with useSearchParams, which needs this */}
      <Suspense fallback={null}>
        <Chat />
      </Suspense>
    </AgendaFrame>
  );
}

const EXAMPLES = ["e1", "e7", "e3", "e2", "e4", "e8"] as const;

/** "Follow-up: Budget review" / "Debrief: Budget review" above a message about a meeting. */
function meetingLabel(message: ChatMessage, fmt: ReturnType<typeof useChat>["fmt"], titleOf: (id: string) => string | null): string | null {
  if (message.debriefMeetingId) {
    const title = titleOf(message.debriefMeetingId);
    return title ? fmt.t("ai:chat.debriefFor", { title }) : fmt.t("ai:chat.debriefGeneric");
  }
  if (message.followUpMeetingId && message.role === "assistant") {
    const title = titleOf(message.followUpMeetingId);
    return title ? fmt.t("ai:chat.followUpFor", { title }) : fmt.t("ai:chat.followUpGeneric");
  }
  return null;
}

function Bubble({ message, children, label, fmt }: { message: ChatMessage; children?: React.ReactNode; label: string | null; fmt: ReturnType<typeof useChat>["fmt"] }) {
  const mine = message.role === "user";
  return (
    <li className={`flex flex-col ${mine ? "items-end" : "items-start"}`} data-chat-message={message.role}>
      <span className="sr-only">{mine ? fmt.t("ai:web.you") : fmt.t("ai:web.assistant")}</span>
      {message.content.trim() && (
        <div className={`max-w-[min(640px,92%)] rounded-2xl px-4 py-2.5 text-[0.92rem] leading-relaxed whitespace-pre-wrap break-words ${mine ? "rounded-br-md bg-inverse text-on-inverse" : "rounded-bl-md border border-white/[0.08] bg-white/[0.04] text-white/90"}`}>
          {label && <span className={`mb-1 block text-[0.74rem] font-medium tracking-wide uppercase ${mine ? "text-on-inverse/60" : "text-white/50"}`}>{label}</span>}
          {message.content}
        </div>
      )}
      {children}
    </li>
  );
}

function Chat() {
  const lang = useLang();
  const s = useAgenda();
  const href = useHref();
  const router = useRouter();
  const toast = useToast();
  const { snapshot, chat, fmt } = useChat(lang);
  const [text, setText] = useState("");
  const [clearing, setClearing] = useState(false);
  const [confirmingAll, setConfirmingAll] = useState(false);
  const listEnd = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const { thread, isLoaded, isSending, error, failedRequest } = snapshot;
  // what the chat was opened for: follow-up ideas from the computer notification, or a debrief
  // from the meeting details. Read once, from the router (window.location still shows the old
  // address on the first render after an in-app jump)
  const search = useSearchParams();
  const [opened] = useState(() => chatParams(search.toString()));
  const followUpMeetingId = opened.followUpMeetingId;
  const taggedMeetingId = opened.debriefMeetingId ?? followUpMeetingId;
  const [debriefOpen, setDebriefOpen] = useState(opened.debriefMeetingId !== null);
  const [debriefText, setDebriefText] = useState("");
  // where the microphone writes: the message box or the debrief panel
  const [capture, setCapture] = useState<"composer" | "debrief">("composer");
  const [autoStarted, setAutoStarted] = useState(false);
  const [spokenReplies, setSpokenReplies] = useSpokenReplySetting();

  useEffect(() => {
    onChatCopied(() => toast(fmt.t("ai:web.copied")));
    return () => onChatCopied(null);
  }, [toast, fmt]);

  // "New with AI" and the Dashboard card hand a first message over
  useEffect(() => {
    if (!chat || !isLoaded) return;
    const words = takeHandoff();
    if (words) void chat.send(words);
  }, [chat, isLoaded]);

  // a click on our own "How did <meeting> go?" notification asks for follow-up ideas by itself
  // (once per meeting or occurrence); a link opened any other way shows the button instead
  useEffect(() => {
    if (!chat || !followUpMeetingId) return;
    let live = true;
    void takeNotificationClick(followUpMeetingId).then((clicked) => {
      if (!live || !clicked) return;
      setAutoStarted(true);
      void chat.startFollowUp(followUpMeetingId, opened.occurrence);
    });
    return () => {
      live = false;
    };
  }, [chat, followUpMeetingId, opened.occurrence]);

  // the newest message stays in view
  const count = thread.messages.length;
  useEffect(() => {
    listEnd.current?.scrollIntoView({ block: "end", behavior: count > 0 ? "smooth" : "auto" });
  }, [count, isSending]);

  const records: ChatRecords = { meetings: s.meetings, tasks: s.tasks, notes: s.notes };
  const pending = useMemo(() => selectPendingActionIds(thread), [thread]);
  const latestAssistant = [...thread.messages].reverse().find((m) => m.role === "assistant");
  const now = useNow();
  const plan = effectivePlan(s.entitlement, now || 0);
  // the saved count is from the last answer: after a plan change or a new period it is out of
  // date, so the pill shows the current plan until the next answer brings fresh numbers
  const stale = !!thread.usage && s.ready && (thread.usage.plan !== plan || (now > 0 && Date.parse(thread.usage.resetsAt) <= now));
  const usage = describeUsage(fmt, stale ? null : thread.usage, { plan, limit: PLAN_AI_LIMITS[plan] });
  const errorText = error ? describeAssistantError(fmt, error) : null;

  const titleOf = (id: string): string | null => {
    const m = s.meetings.find((x) => x.id === id);
    if (!m) return null;
    if (id === followUpMeetingId && opened.occurrence) return findOccurrence(m, opened.occurrence)?.title ?? m.title;
    return m.title;
  };
  const taggedTitle = taggedMeetingId ? titleOf(taggedMeetingId) : null;
  const showFollowUpButton =
    followUpMeetingId !== null && !autoStarted && isLoaded && !isSending && LIVE && !(thread.followUpsRequested ?? []).includes(followUpEntry(followUpMeetingId, opened.occurrence));

  // spoken replies: each new answer is read aloud while the speaker is on (kept in this browser)
  const noVoice = () => toast(fmt.t("ai:voice.noVoice"));
  useSpokenReplies({ messages: thread.messages, lang, enabled: spokenReplies, onNoVoice: noVoice });

  // a spoken "yes" or "no" with cards waiting acts on them without asking the AI (as on the phone)
  const voiceCommand = async (command: "confirm" | "cancel") => {
    if (!chat) return;
    if (command === "cancel") {
      for (const id of pending) chat.reject(id);
      const message = fmt.t("ai:voice.dismissed");
      toast(message);
      if (spokenReplies) void speak(message, lang, { onNoVoice: noVoice });
      return;
    }
    const results = await chat.confirmLatest();
    if (results.length === 0) return;
    const ok = results.filter((r) => r.status === "done").length;
    const message = results.length === 1 ? describeResult(fmt, results[0]).message : ok === results.length ? fmt.t("ai:results.allDone", { count: ok }) : fmt.t("ai:results.someFailed", { done: ok, total: results.length });
    toast(message, { tone: ok === results.length ? "ok" : "error" });
    if (spokenReplies) void speak(message, lang, { onNoVoice: noVoice });
  };

  const voice = useVoiceInput({
    lang,
    onTranscript: (words) => (capture === "debrief" ? setDebriefText(words) : setText(words)),
    onFinal: (words, meta) => {
      if (capture === "debrief") {
        // the debrief never sends by itself: the user reads it and clicks "Create tasks"
        setCapture("composer");
        if (words.trim()) setDebriefText(words);
        return;
      }
      const route = routeFinalTranscript({ text: words, sendable: chat && words.trim() && !isSending && isLoaded ? words.trim() : null, autoSend: meta.autoSend, hasPending: pending.length > 0, lang });
      if (route.kind === "edit") {
        setText(route.text);
        box.current?.focus();
        return;
      }
      setText("");
      if (route.kind === "command") {
        void voiceCommand(route.command);
        return;
      }
      // speaking to the assistant turns spoken replies on (visibly, on the speaker button)
      if (!spokenReplies) setSpokenReplies(true);
      void chat?.send(route.text);
    },
    onProblem: (problem) => {
      setCapture("composer");
      toast(fmt.t(`ai:voice.${problem}`), { tone: problem === "noSpeech" ? "ok" : "error" });
    },
  });
  const composerListening = voice.listening && capture === "composer";
  const debriefListening = voice.listening && capture === "debrief";
  const toggleComposerMic = () => {
    if (voice.listening && capture === "debrief") return;
    setCapture("composer");
    voice.toggle();
  };
  const toggleDebriefMic = () => {
    if (voice.listening && capture === "composer") return;
    setCapture("debrief");
    voice.toggle();
  };
  const closeDebrief = () => {
    if (debriefListening) voice.cancel();
    setCapture("composer");
    setDebriefOpen(false);
  };
  const debriefSendable = debriefText.trim() && isLoaded && !isSending && LIVE ? debriefText.trim().slice(0, AI_LIMITS.maxMessageChars) : null;
  const sendDebrief = () => {
    if (!chat || !debriefSendable || !taggedMeetingId) return;
    setDebriefText("");
    setDebriefOpen(false);
    void chat.startDebrief(taggedMeetingId, debriefSendable);
  };

  const send = (words: string, origin?: "suggestion") => {
    if (!chat || !words.trim() || isSending) return;
    void chat.send(words, origin ? { origin } : {});
    if (!origin) setText("");
    box.current?.focus();
  };

  const confirm = async (id: string) => {
    if (!chat) return;
    const result = await chat.confirm(id);
    // a failure is shown on its card; a toast says the outcome too (the card may be off screen)
    if (result.status === "done" && !result.duplicate) toast(describeResult(fmt, result).message);
  };

  const confirmAll = async () => {
    if (!chat) return;
    setConfirmingAll(true);
    try {
      const results = await chat.confirmAll();
      const ok = results.filter((r) => r.status === "done").length;
      if (results.length > 0) toast(ok === results.length ? fmt.t("ai:results.allDone", { count: ok }) : fmt.t("ai:results.someFailed", { done: ok, total: results.length }), { tone: ok === results.length ? "ok" : "error" });
    } finally {
      setConfirmingAll(false);
    }
  };

  const undo = async (id: string) => {
    if (!chat) return;
    try {
      const outcome = await chat.undoNote(id);
      toast(outcome === "changed" ? fmt.t("ai:results.noteUndoChanged") : fmt.t("ai:results.noteUndone"));
    } catch {
      toast(fmt.t("common:errors.unknown"), { tone: "error" });
    }
  };

  const openInRequests = (words: string) => router.push(href(`/app/assistant/?new=${encodeURIComponent(words)}`));

  const cardsOf = (m: ChatMessage) => m.actionIds.map((id) => thread.actions[id]).filter((x): x is ProposedActionState => !!x);

  return (
    <div className="mx-auto flex w-full max-w-[820px] flex-col" data-chat-page>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="min-w-0 flex-1 text-[0.86rem] text-white/55">{fmt.t(LIVE && AI_THREAD_SYNC ? "ai:web.sharedNote" : "ai:web.sharedNoteLocal")}</p>
        {usage && (
          <span title={usage.accessibilityLabel} aria-label={usage.accessibilityLabel} className={`rounded-full border px-2.5 py-1 text-[0.76rem] font-medium ${usage.exhausted ? "border-accent/35 bg-accent/[0.08] text-accent-soft" : "border-white/12 bg-white/[0.04] text-white/70"}`} data-chat-usage>
            {usage.label}
          </span>
        )}
        <IconButton
          label={fmt.t(spokenReplies ? "ai:voice.repliesOn" : "ai:voice.repliesOff")}
          aria-pressed={spokenReplies}
          onClick={() => setSpokenReplies(!spokenReplies)}
          className={spokenReplies ? "text-white" : ""}
          data-chat-spoken={spokenReplies ? "on" : "off"}
        >
          {spokenReplies ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </IconButton>
        {thread.messages.length > 0 && (
          <IconButton label={fmt.t("ai:chat.clear")} onClick={() => setClearing(true)} disabled={isSending}>
            <Trash2 className="h-4 w-4" />
          </IconButton>
        )}
      </div>

      {followUpMeetingId && (
        <div className="mt-3 flex flex-wrap items-center gap-2.5 rounded-xl border border-[#4f8cf0]/30 bg-[#4f8cf0]/[0.08] px-3.5 py-2.5" data-chat-followup>
          <CalendarCheck className="h-4 w-4 shrink-0 text-[#8fb6f7]" aria-hidden />
          <p className="min-w-0 flex-1 text-[0.88rem] text-white/85">{taggedTitle ? fmt.t("ai:chat.followUpFor", { title: taggedTitle }) : fmt.t("ai:chat.followUpGeneric")}</p>
          {showFollowUpButton && (
            <Button variant="primary" className="h-9!" onClick={() => void chat?.startFollowUp(followUpMeetingId, opened.occurrence)} data-chat-followup-start>
              {fmt.t("ai:chat.followUpStart")}
            </Button>
          )}
          {!debriefOpen && (
            <Button variant="detail" className="h-9!" onClick={() => setDebriefOpen(true)} data-chat-debrief-open>
              {fmt.t("ai:chat.debriefOpen")}
            </Button>
          )}
        </div>
      )}

      {debriefOpen && taggedMeetingId && (
        <section className="surface mt-3 rounded-2xl p-4" aria-labelledby="debrief-title" data-chat-debrief>
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="h-[18px] w-[18px] shrink-0 text-[color:color-mix(in_srgb,#7c6cf0_70%,var(--color-white))]" aria-hidden />
            <h2 id="debrief-title" className="min-w-0 flex-1 text-[0.98rem] font-semibold">
              {taggedTitle ? fmt.t("ai:chat.debriefFor", { title: taggedTitle }) : fmt.t("ai:chat.debriefGeneric")}
            </h2>
            <IconButton label={fmt.t("ai:chat.debriefClose")} onClick={closeDebrief} data-chat-debrief-close>
              <X className="h-4 w-4" />
            </IconButton>
          </div>
          <p id="debrief-hint" className="mt-1.5 text-[0.86rem] leading-relaxed text-white/65">{fmt.t("ai:chat.debriefHint")}</p>
          <textarea
            value={debriefText}
            onChange={(e) => setDebriefText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                sendDebrief();
              }
            }}
            rows={4}
            maxLength={AI_LIMITS.maxMessageChars}
            placeholder={fmt.t(debriefListening ? "ai:voice.listening" : "ai:chat.debriefPlaceholder")}
            aria-label={fmt.t("ai:chat.debriefPlaceholder")}
            aria-describedby="debrief-hint"
            readOnly={debriefListening}
            disabled={!LIVE}
            className={`${inputClass} mt-3 h-auto! min-h-24 resize-y py-2.5 leading-relaxed`}
            data-chat-debrief-input
          />
          <div className="mt-3 flex items-center gap-2">
            {voice.supported && (
              <button
                type="button"
                onClick={toggleDebriefMic}
                disabled={!LIVE || composerListening}
                aria-label={fmt.t(debriefListening ? "ai:chat.debriefStop" : "ai:chat.debriefMic")}
                title={fmt.t(debriefListening ? "ai:chat.debriefStop" : "ai:chat.debriefMic")}
                aria-pressed={debriefListening}
                className={`grid h-10 w-10 place-items-center rounded-full border transition-colors disabled:opacity-40 ${debriefListening ? "border-accent bg-accent text-white" : "border-white/15 text-white/75 hover:border-white/30 hover:text-white"}`}
                data-chat-debrief-mic
              >
                {debriefListening ? <Square className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
              </button>
            )}
            <span className="flex-1" />
            <Button variant="primary" className="h-10!" onClick={sendDebrief} disabled={!debriefSendable || debriefListening} data-chat-debrief-send>
              {fmt.t("ai:chat.debriefSend")}
            </Button>
          </div>
        </section>
      )}

      {!LIVE && <p className="mt-3 rounded-xl border border-warm/30 bg-warm/[0.07] px-3.5 py-2.5 text-[0.86rem] text-white/85">{fmt.t("ai:web.previewOnly")}</p>}

      {!isLoaded && s.user ? (
        <div className="py-16">
          <Spinner label={fmt.t("ai:chat.loading")} />
        </div>
      ) : (
        <div className="mt-4 flex-1">
          {thread.messages.length === 0 && (
            <section className="surface rounded-2xl p-5" data-chat-welcome>
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#7c6cf0]/15 text-[color:color-mix(in_srgb,#7c6cf0_70%,var(--color-white))]">
                  <Sparkles className="h-[18px] w-[18px]" aria-hidden />
                </span>
                <p className="text-[0.92rem] leading-relaxed text-white/85">{fmt.t("ai:chat.welcome")}</p>
              </div>
              <p className="mt-4 text-[0.78rem] font-medium tracking-wide text-white/50 uppercase">{fmt.t("ai:chat.examplesTitle")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EXAMPLES.map((key) => (
                  <button key={key} type="button" onClick={() => send(fmt.t(`ai:examples.${key}`), "suggestion")} disabled={!LIVE || isSending} className="rounded-full border border-white/12 px-3 py-1.5 text-left text-[0.84rem] text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50">
                    {fmt.t(`ai:examples.${key}`)}
                  </button>
                ))}
              </div>
            </section>
          )}

          <ol className="space-y-4" aria-live="polite" aria-relevant="additions">
            {thread.messages.map((m) => {
              const cards = cardsOf(m);
              const latest = m.id === latestAssistant?.id;
              return (
                <Bubble key={m.id} message={m} fmt={fmt} label={meetingLabel(m, fmt, titleOf)}>
                  {cards.length > 0 && (
                    <div className="mt-2 w-full max-w-[min(640px,100%)] space-y-2.5">
                      {cards.map((state) => (
                        <ActionCard
                          key={state.action.id}
                          state={state}
                          fmt={fmt}
                          href={href}
                          records={records}
                          onConfirm={() => void confirm(state.action.id)}
                          onReject={() => chat?.reject(state.action.id)}
                          onUndo={() => void undo(state.action.id)}
                        />
                      ))}
                    </div>
                  )}
                  {m.role === "assistant" && m.startRequest && MATTERS_ENABLED && (
                    <Button variant="detail" className="mt-2" onClick={() => openInRequests(m.startRequest ?? "")}>
                      {fmt.t("ai:chat.startRequest")}
                    </Button>
                  )}
                  {latest && !isSending && m.suggestions.length > 0 && (
                    <div className="mt-2 flex max-w-[min(640px,100%)] flex-wrap gap-2">
                      {m.suggestions.map((sug) => (
                        <button key={sug} type="button" onClick={() => send(sug, "suggestion")} className="rounded-full border border-white/12 px-3 py-1.5 text-left text-[0.82rem] text-white/75 transition-colors hover:border-white/30 hover:text-white">
                          {sug}
                        </button>
                      ))}
                    </div>
                  )}
                </Bubble>
              );
            })}
          </ol>

          {isSending && (
            <p className="mt-4 flex items-center gap-2 text-[0.86rem] text-white/55" role="status">
              <span className="flex gap-1" aria-hidden>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/50" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/50 [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/50 [animation-delay:300ms]" />
              </span>
              {snapshot.debriefInFlight ? fmt.t("ai:chat.debriefLoading") : snapshot.followUpInFlight ? fmt.t("ai:chat.followUpLoading") : fmt.t("ai:chat.thinking")}
            </p>
          )}

          {errorText && !isSending && (
            <div role="alert" className="mt-4 rounded-xl border border-accent/30 bg-accent/[0.07] px-3.5 py-3 text-[0.86rem] text-white/85" data-chat-error>
              <p>{errorText.message}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {errorText.recovery === "retry" && failedRequest && (
                  <Button onClick={() => void chat?.retry()} className="h-9!">
                    {fmt.t("ai:chat.retry")}
                  </Button>
                )}
                {errorText.recovery === "upgrade" && (
                  <Button variant="detail" className="h-9!" onClick={() => router.push(href("/app/account"))}>
                    {fmt.t("ai:errors.upgrade")}
                  </Button>
                )}
              </div>
            </div>
          )}
          <div ref={listEnd} />
        </div>
      )}

      <div className="sticky bottom-[4.5rem] z-10 mt-5 bg-ink-950/90 pt-2 pb-2 backdrop-blur-xl lg:bottom-0 lg:pb-4">
        {pending.length > 1 && (
          <div className="mb-2 flex flex-wrap items-center gap-3 rounded-xl border border-warm/30 bg-warm/[0.07] px-3.5 py-2.5" data-chat-pending>
            <p className="min-w-0 flex-1 text-[0.86rem] text-white/85">{fmt.t("ai:chat.pending", { count: pending.length })}</p>
            <Button variant="primary" className="h-9!" busy={confirmingAll} onClick={() => void confirmAll()} disabled={pending.some((id) => !isMutatingAction(thread.actions[id].action))}>
              {fmt.t("ai:confirm.confirmAll", { count: pending.length })}
            </Button>
          </div>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <label htmlFor="chat-message" className="sr-only">
            {fmt.t("ai:web.messageLabel")}
          </label>
          <textarea
            id="chat-message"
            ref={box}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(text);
              }
            }}
            rows={Math.min(6, Math.max(1, text.split("\n").length))}
            maxLength={AI_LIMITS.maxMessageChars}
            placeholder={fmt.t(composerListening ? "ai:voice.listening" : "ai:chat.placeholder")}
            readOnly={composerListening}
            disabled={!LIVE || !s.user}
            aria-describedby="chat-hint"
            className={`${inputClass} h-auto! min-h-11 resize-none py-2.5 leading-relaxed`}
            data-chat-input
          />
          {voice.supported && (
            <button
              type="button"
              onClick={toggleComposerMic}
              disabled={!LIVE || !s.user || debriefListening}
              aria-label={fmt.t(composerListening ? "ai:voice.stop" : "ai:voice.start")}
              title={fmt.t(composerListening ? "ai:voice.stop" : "ai:voice.start")}
              aria-pressed={composerListening}
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${composerListening ? "border-accent bg-accent text-white" : "border-white/15 text-white/75 hover:border-white/30 hover:text-white"}`}
              data-chat-mic
            >
              {composerListening ? <Square className="h-4 w-4" aria-hidden /> : <Mic className="h-5 w-5" aria-hidden />}
            </button>
          )}
          <button type="submit" aria-label={fmt.t("ai:chat.send")} title={fmt.t("ai:chat.send")} disabled={!text.trim() || isSending || !LIVE} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-inverse text-on-inverse transition-colors hover:bg-inverse-hover disabled:cursor-not-allowed disabled:opacity-40" data-chat-send>
            <ArrowUp className="h-5 w-5" aria-hidden />
          </button>
        </form>
        <p id="chat-hint" className="mt-1.5 text-[0.74rem] text-white/40 max-lg:hidden">
          {fmt.t("ai:web.enterHint")}
        </p>
      </div>

      {clearing && (
        <Dialog
          title={fmt.t("ai:chat.clearTitle")}
          onClose={() => setClearing(false)}
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => setClearing(false)}>
                {fmt.t("ai:chat.cancel")}
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setClearing(false);
                  void chat?.reset().then(() => toast(fmt.t("ai:web.cleared")));
                }}
                data-chat-clear-confirm
              >
                {fmt.t("ai:chat.clearConfirm")}
              </Button>
            </>
          }
        >
          <p className="text-[0.9rem] text-white/75">{fmt.t("ai:chat.clearMessage")}</p>
        </Dialog>
      )}
    </div>
  );
}
