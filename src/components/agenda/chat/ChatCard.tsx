"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, Sparkles } from "lucide-react";
import { HANDOFF_MAX_CHARS, handToChat } from "@/lib/agenda/ai/handoff";
import { chatT } from "@/lib/agenda/ai/chatI18n";
import { useHref, useLang } from "@/lib/language";
import { inputClass } from "../ui";

/**
 * The AI chat on the Dashboard (W3): one line to ask, which continues in the
 * AI chat, and a link to it. Nothing changes from here.
 */
export function ChatCard() {
  const lang = useLang();
  const href = useHref();
  const router = useRouter();
  const [text, setText] = useState("");
  const t = (key: string) => chatT(lang, key);
  const go = () => {
    const words = text.trim();
    if (!words) return;
    handToChat(words);
    router.push(href("/app/chat"));
  };
  return (
    <section aria-labelledby="dash-chat" data-chat-card-home className="surface overflow-hidden rounded-2xl">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3 sm:px-5">
        <span aria-hidden className="text-[color:color-mix(in_srgb,#7c6cf0_70%,var(--color-white))] [&>svg]:h-[18px] [&>svg]:w-[18px]">
          <Sparkles />
        </span>
        <h2 id="dash-chat" className="min-w-0 flex-1 text-[0.98rem] font-semibold">
          {t("ai:web.cardTitle")}
        </h2>
        <Link href={href("/app/chat")} className="inline-flex h-8 shrink-0 items-center rounded-full px-3 text-[0.8rem] font-medium text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white">
          {t("ai:web.cardOpen")}
        </Link>
      </div>
      <div className="px-4 py-3.5 sm:px-5">
        <p className="text-[0.86rem] text-white/60">{t("ai:web.cardBody")}</p>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
        >
          <label htmlFor="dash-chat-input" className="sr-only">
            {t("ai:web.messageLabel")}
          </label>
          <input id="dash-chat-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={HANDOFF_MAX_CHARS} placeholder={t("ai:examples.e1")} className={inputClass} />
          <button type="submit" aria-label={t("ai:chat.send")} title={t("ai:chat.send")} disabled={!text.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-inverse text-on-inverse transition-colors hover:bg-inverse-hover disabled:cursor-not-allowed disabled:opacity-40">
            <ArrowUp className="h-[18px] w-[18px]" aria-hidden />
          </button>
        </form>
      </div>
    </section>
  );
}
