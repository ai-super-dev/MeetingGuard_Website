"use client";

import { Bot, CloudCog, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useAs } from "@/lib/agenda/assistantI18n";
import { useHref } from "@/lib/language";
import { Button } from "../ui";

/**
 * Before first use, on the web as in the app (A6): what the assistant does
 * with the owner's data, word for word the app's consent (version 1). "I
 * agree" records it on the server (matterSettings consent), which refuses
 * every AI call until then; it counts for the app too.
 */
export function Consent({ busy, onAgree }: { busy: boolean; onAgree: () => void }) {
  const t = useAs();
  const href = useHref();
  const points = [
    { key: "p1", Icon: CloudCog, text: t.consent.p1 },
    { key: "p2", Icon: ShieldCheck, text: t.consent.p2 },
    { key: "p3", Icon: Trash2, text: t.consent.p3 },
  ];
  return (
    <div className="mx-auto w-full max-w-[640px]">
      <section aria-labelledby="consent-title" className="surface overflow-hidden rounded-2xl">
        <div className="relative px-5 pt-7 pb-5 sm:px-7">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(79,141,249,0.18),transparent)]" />
          <span aria-hidden className="relative grid h-12 w-12 place-items-center rounded-2xl bg-[linear-gradient(135deg,#4f8df9,#2563eb)] text-[#fff] shadow-[0_10px_28px_rgba(37,99,235,0.3)]">
            <Bot className="h-6 w-6" />
          </span>
          <h2 id="consent-title" className="relative mt-4 text-[1.35rem] font-semibold tracking-[-0.015em]">
            {t.consent.title}
          </h2>
          <p className="relative mt-1 text-[0.9rem] text-white/60">{t.consent.subtitle}</p>
        </div>
        <ul className="space-y-4 px-5 sm:px-7">
          {points.map(({ key, Icon, text }) => (
            <li key={key} className="flex items-start gap-3.5">
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#4f8df9]/12 text-[color:color-mix(in_srgb,#4f8df9_75%,var(--color-white))]">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <p className="pt-1 text-[0.9rem] leading-relaxed text-white/80">{text}</p>
            </li>
          ))}
        </ul>
        <div className="px-5 pt-6 pb-6 sm:px-7">
          <p className="text-[0.95rem] font-semibold">{t.consent.p4}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="meeting" onClick={onAgree} busy={busy} className="h-11 px-6">
              {t.consent.agree}
            </Button>
            <Link href={href("/app")} className="inline-flex h-11 items-center rounded-lg px-4 text-[0.88rem] font-medium text-white/70 hover:bg-white/[0.06] hover:text-white">
              {t.consent.later}
            </Link>
            <a href={href("/privacy-policy")} target="_blank" rel="noopener" className="ml-auto text-[0.8rem] text-white/50 underline-offset-2 hover:text-white hover:underline">
              {t.consent.privacy}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
