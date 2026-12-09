import Link from "next/link";
import { ArrowLeft, ArrowRight, Monitor } from "lucide-react";
import { Reveal } from "@/components/motion";
import { CheckList, Headline } from "@/components/page/blocks";
import { desktopAppContent } from "@/content/desktopApp";
import { localize, type Lang } from "@/lib/routes";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

/*
 * The "Desktop app" page (S8): how to install the web agenda as an app on
 * Windows and Mac. The text lives in src/content/desktopApp.ts; the app itself
 * is src/lib/agenda/desktop.ts and src/components/agenda/DesktopApp.tsx.
 */

const BACK = { en: "Back to home", es: "Volver al inicio" };

export function desktopAppMetadata(lang: Lang) {
  const c = desktopAppContent[lang];
  return pageMetadata({ lang, path: c.path, title: c.title, description: c.description });
}

export function DesktopAppPage({ lang }: { lang: Lang }) {
  const c = desktopAppContent[lang];
  return (
    <section aria-labelledby="desktop-title" className="relative min-h-screen overflow-x-clip pt-32 sm:pt-40" data-desktop-page>
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(79,141,249,0.18),transparent)] blur-2xl"
      />
      <div className="container-page relative max-w-3xl pb-24">
        <Link href={localize("/", lang)} className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {BACK[lang]}
        </Link>

        <Reveal>
          <p className="eyebrow mt-10 flex items-center gap-2">
            <Monitor className="h-4 w-4 text-[#4f8df9]" aria-hidden />
            Meeting Guard AI
          </p>
          <Headline as="h1" id="desktop-title" line1={c.title} className="mt-3" />
          <p className="mt-6 leading-relaxed text-white/70">{c.lead}</p>
          {siteConfig.agendaOpen && (
            <Link
              href={localize("/app", lang)}
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-inverse px-5 text-[0.88rem] font-medium text-on-inverse transition hover:bg-inverse-hover"
            >
              {c.open}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
          <p className="mt-3 text-[0.8rem] text-white/45">{c.note}</p>
        </Reveal>

        <Reveal delay={0.05} className="mt-12">
          <div className="surface rounded-2xl p-6 sm:p-8">
            <h2 className="text-[1.15rem] font-semibold text-white">{c.gainsHeading}</h2>
            <CheckList items={c.gains} className="mt-4" />
          </div>
        </Reveal>

        <Reveal delay={0.1} className="mt-12">
          <h2 className="text-[1.3rem] font-semibold text-white">{c.installHeading}</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {c.ways.map((way) => (
              <div key={way.heading} className="surface rounded-2xl p-6">
                <h3 className="text-[1.02rem] font-semibold text-white">{way.heading}</h3>
                {way.note && <p className="mt-1 text-[0.82rem] text-white/50">{way.note}</p>}
                <ol className="mt-4 space-y-3">
                  {way.steps.map((step, i) => (
                    <li key={step} className="flex gap-3">
                      <span
                        aria-hidden
                        className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#4f8df9]/15 text-[0.75rem] font-semibold text-[color:color-mix(in_srgb,#4f8df9_75%,var(--color-white))]"
                      >
                        {i + 1}
                      </span>
                      <span className="pt-0.5 text-[0.92rem] leading-snug text-white/80">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.15} className="mt-12">
          <div className="surface rounded-2xl p-6 sm:p-8">
            <h2 className="text-[1.15rem] font-semibold text-white">{c.goodHeading}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-white/65 marker:text-white/30">
              {c.good.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
