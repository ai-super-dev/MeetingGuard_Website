"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { HANDOFF_MAX_CHARS, handToChat } from "@/lib/agenda/ai/handoff";
import { chatT } from "@/lib/agenda/ai/chatI18n";
import { useHref, useLang } from "@/lib/language";
import { Button, Dialog, inputClass } from "../ui";

/**
 * "New with AI" in the New meeting form (W3): the meeting described in the
 * user's own words goes to the AI chat, which shows it as a card to confirm.
 * Nothing is saved from here.
 */
export function NewWithAi({ onLeave }: { onLeave: () => void }) {
  const lang = useLang();
  const href = useHref();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const t = (key: string) => chatT(lang, `ai:web.${key}`);

  const go = () => {
    const words = text.trim();
    if (!words) return;
    setOpen(false);
    onLeave();
    handToChat(words);
    router.push(href("/app/chat"));
  };

  return (
    <>
      <Button variant="detail" className="h-9! px-3!" onClick={() => setOpen(true)} data-new-with-ai>
        <Sparkles className="h-4 w-4" aria-hidden />
        {t("newWithAi")}
      </Button>
      {open && (
        <Dialog
          title={t("newWithAiTitle")}
          onClose={() => setOpen(false)}
          size="sm"
          footer={
            <Button variant="primary" onClick={go} disabled={!text.trim()} data-new-with-ai-send>
              {t("newWithAiSend")}
            </Button>
          }
        >
          <label htmlFor="new-with-ai" className="block text-[0.86rem] leading-relaxed text-white/70">
            {t("newWithAiHint")}
          </label>
          <textarea
            id="new-with-ai"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                go();
              }
            }}
            placeholder={t("newWithAiPlaceholder")}
            maxLength={HANDOFF_MAX_CHARS}
            rows={4}
            autoFocus
            className={`${inputClass} mt-3 h-auto! resize-y py-2.5 leading-relaxed`}
          />
        </Dialog>
      )}
    </>
  );
}
