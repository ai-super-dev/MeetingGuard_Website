"use client";

/*
 * Home sections added by the website brief: the daily briefing block, the
 * pricing teaser, the assistant section (its walkthrough video and the
 * waitlist) and the FAQ (5).
 */

import { Crown, Gift, Sparkles, Volume2 } from "lucide-react";
import { WaitlistForm } from "@/components/forms/Forms";
import { Reveal } from "@/components/motion";
import { CheckList, Headline, Tag } from "@/components/page/blocks";
import { FaqAccordion, type FaqItem } from "@/components/page/FaqAccordion";
import { SummaryScreen } from "@/components/phone/flows";
import { PhoneShot } from "@/components/phone/PhoneShot";
import { useT } from "@/lib/language";

/* ---------- daily briefing ---------- */

export function Briefing() {
  const t = useT();
  const b = t.briefing;
  return (
    <section id="briefing" aria-labelledby="briefing-title" className="relative overflow-x-clip py-14 sm:py-[4.5rem]">
      <div className="container-page">
        <div className="mx-auto grid max-w-[1000px] items-center gap-14 md:grid-cols-2 md:gap-16">
          <Reveal className="order-2 text-center md:order-1 md:text-left">
            <p className="eyebrow flex items-center justify-center gap-2 md:justify-start">
              <Volume2 className="h-4 w-4 text-[#2dd4bf]" aria-hidden />
              {b.eyebrow}
            </p>
            <Headline id="briefing-title" line1={b.line1} line2={b.line2} className="mt-3" />
            <p className="mx-auto mt-4 max-w-md text-[0.98rem] leading-relaxed text-white/60 md:mx-0">{b.body}</p>
            <CheckList items={b.points} className="mx-auto mt-6 w-fit text-left md:mx-0" />
          </Reveal>
          <Reveal delay={0.1} className="relative order-1 flex flex-col items-center md:order-2">
            <div
              aria-hidden
              className="absolute top-1/2 left-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(45,212,191,0.16),transparent)] blur-2xl"
            />
            <div className="relative">
              <PhoneShot kind="android" bodyHeight={470}>
                <SummaryScreen />
              </PhoneShot>
            </div>
            <div className="relative mt-5">
              <Tag>{b.androidOnly}</Tag>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ---------- pricing teaser ---------- */

export function PricingTeaser() {
  const t = useT();
  const p = t.pricingTeaser;
  const icons = [Gift, Sparkles, Crown];
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="relative overflow-x-clip py-14 sm:py-[4.5rem]">
      <div className="container-page">
        <Reveal className="surface relative mx-auto max-w-[1000px] overflow-hidden rounded-3xl px-6 py-12 text-center sm:px-12">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-32 left-1/2 h-[300px] w-[600px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,77,94,0.16),transparent)]"
          />
          <p className="eyebrow relative">{p.eyebrow}</p>
          <Headline id="pricing-title" line1={p.line1} line2={p.line2} className="relative mt-3" />
          <ul className="relative mx-auto mt-9 grid max-w-3xl gap-3 sm:grid-cols-3">
            {p.plans.map((plan, i) => {
              const Icon = icons[i];
              return (
                <li key={plan.name} className="flex flex-col items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-5">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/12 text-accent-soft">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-[0.92rem] font-medium text-white/85">{plan.name}</span>
                  <span className="-mt-1.5 text-[0.84rem] leading-snug text-white/60">{plan.detail}</span>
                </li>
              );
            })}
          </ul>
          <p className="relative mt-9 text-[0.8rem] text-white/45">{p.note}</p>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- assistant (A7: the section with the walkthrough video) ---------- */

/**
 * The AI executive assistant: what it is, the walkthrough video (the web agenda with sample
 * data, captions burned in, so it works without sound), what it never does, and the waitlist.
 * The video loads only when played (the still image shows until then).
 */
export function AssistantTeaser() {
  const t = useT();
  const a = t.assistantTeaser;
  return (
    <section id="assistant" aria-labelledby="assistant-title" className="relative overflow-x-clip py-14 sm:py-[4.5rem]">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="eyebrow flex items-center justify-center gap-2">
            <Sparkles className="h-4 w-4 text-warm" aria-hidden />
            {a.eyebrow}
          </p>
          <Headline id="assistant-title" line1={a.line1} line2={a.line2} className="mt-3" />
          <p className="mx-auto mt-4 max-w-xl text-[0.98rem] leading-relaxed text-white/60">{a.body}</p>
        </Reveal>

        <Reveal delay={0.1} className="relative mx-auto mt-10 max-w-[1000px]">
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 rounded-full bg-[radial-gradient(closest-side,rgba(79,141,249,0.16),transparent)] blur-2xl"
          />
          <figure className="relative">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#05070d] shadow-[0_30px_80px_rgba(0,0,0,0.45)] sm:rounded-3xl">
              <video
                key={a.video.src}
                controls
                playsInline
                preload="none"
                poster={a.video.poster}
                aria-label={a.video.label}
                className="block aspect-[8/5] h-auto w-full bg-[#05070d]"
              >
                <source src={a.video.src} type="video/mp4" />
              </video>
            </div>
            <figcaption className="mt-3 text-center text-[0.8rem] text-white/45">{a.video.note}</figcaption>
          </figure>
        </Reveal>

        <Reveal delay={0.1} className="mx-auto mt-10 grid max-w-[1000px] items-start gap-10 md:grid-cols-2 md:gap-16">
          <CheckList items={a.points} className="mx-auto w-fit md:mx-0" />
          <div className="mx-auto w-full max-w-md md:mx-0">
            <WaitlistForm id="home-waitlist" className="text-left" />
            <p className="mt-2 text-center text-[0.8rem] text-white/45 md:text-left">{a.addon}</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- FAQ (5) ---------- */

export function FaqHome({ items }: { items: readonly FaqItem[] }) {
  const t = useT();
  return (
    <section id="faq" aria-labelledby="faq-title" className="relative overflow-x-clip py-14 sm:py-[4.5rem]">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Headline id="faq-title" line1={t.faqHome.title} />
        </Reveal>
        <Reveal delay={0.1} className="mx-auto mt-10 max-w-3xl">
          <FaqAccordion items={items} defaultOpen={0} />
        </Reveal>
      </div>
    </section>
  );
}
