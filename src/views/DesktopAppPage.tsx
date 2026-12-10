import Link from "next/link";
import { ArrowLeft, Minus, Monitor, Square, X } from "lucide-react";
import { INSTALL_CAPTURE_SCRIPT } from "@/components/agenda/DesktopApp";
import { CheckList, Headline } from "@/components/page/blocks";
import { DesktopInstall } from "@/components/page/DesktopInstall";
import { AppMark } from "@/components/ui/Logo";
import { StoreBadges } from "@/components/ui/StoreBadges";
import { desktopAppContent, STEPS_ID } from "@/content/desktopApp";
import { MANIFEST_PATH } from "@/lib/agenda/desktop";
import { DOWNLOAD_ID } from "@/lib/download";
import { localize, type Lang } from "@/lib/routes";
import { pageMetadata } from "@/lib/seo";

/*
 * The "Desktop app" page (S8): how to install the Meeting Guard AI web app as
 * an app on Windows and Mac. The text lives in src/content/desktopApp.ts; the
 * app itself is src/lib/agenda/desktop.ts and src/components/agenda/DesktopApp.tsx.
 *
 * Everything is in the HTML and visible on load (no fade-in), so search
 * engines index it and the install button is on the first screen. The page
 * links the app's manifest, so Chrome and Edge can install the app from here.
 * The header's Download presses this page's install button (#download).
 */

export function desktopAppMetadata(lang: Lang) {
  const c = desktopAppContent[lang];
  return { ...pageMetadata({ lang, path: c.path, title: c.title, description: c.description }), manifest: MANIFEST_PATH[lang] };
}

/** The screenshot, made from the web app with sample data (scripts in the S8 notes). */
const SHOT = { width: 2400, height: 1500 };
const shot = (lang: Lang, w: number) => `/images/desktop-app-${lang}-${w}.webp`;

const BACK = { en: "Back to home", es: "Volver al inicio" };

export function DesktopAppPage({ lang }: { lang: Lang }) {
  const c = desktopAppContent[lang];
  return (
    <div className="relative overflow-x-clip" data-desktop-page>
      {/* Chrome and Edge can offer the install before the page's scripts start */}
      <script dangerouslySetInnerHTML={{ __html: INSTALL_CAPTURE_SCRIPT }} />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(10,142,249,0.16),transparent)] blur-2xl"
      />

      <section id={DOWNLOAD_ID} aria-labelledby="desktop-title" className="relative pt-28 pb-14 sm:pt-32 lg:pt-36">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          <div>
            <Link href={localize("/", lang)} className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white">
              <ArrowLeft className="h-4 w-4" aria-hidden /> {BACK[lang]}
            </Link>
            <p className="eyebrow mt-6 flex items-center gap-2">
              <Monitor className="h-4 w-4 text-brand" aria-hidden />
              {c.free}
            </p>
            <Headline as="h1" id="desktop-title" line1={c.title} className="mt-3" />
            <p className="mt-5 max-w-[56ch] leading-relaxed text-white/70">{c.lead}</p>
            <DesktopInstall lang={lang} />
          </div>

          <figure className="theme-dark">
            <div className="overflow-hidden rounded-xl border border-white/12 bg-ink-900 shadow-[0_30px_90px_rgba(0,0,0,0.55)]">
              {/* the app's own window: its icon and name in the title bar */}
              <div aria-hidden className="flex h-9 items-center gap-2 border-b border-white/[0.08] bg-bar px-3">
                <AppMark className="h-4 w-4" sizes="32px" />
                <span className="text-[0.75rem] font-medium text-white/75">Meeting Guard AI</span>
                <span className="ml-auto flex items-center gap-4 text-white/45">
                  <Minus className="h-3.5 w-3.5" />
                  <Square className="h-3 w-3" />
                  <X className="h-3.5 w-3.5" />
                </span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- two sizes made by hand for a sharp screenshot on high-density screens */}
              <img
                src={shot(lang, 1280)}
                srcSet={`${shot(lang, 1280)} 1280w, ${shot(lang, SHOT.width)} ${SHOT.width}w`}
                sizes="(min-width: 1280px) 720px, (min-width: 1024px) 56vw, 100vw"
                width={SHOT.width}
                height={SHOT.height}
                alt={c.screenshotAlt}
                fetchPriority="high"
                className="block h-auto w-full"
              />
            </div>
          </figure>
        </div>

        <div className="container-page mt-10">
          <div className="surface flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="max-w-[60ch]">
              <h2 className="text-[1.1rem] font-semibold text-white">{c.phoneHeading}</h2>
              <p className="mt-1.5 text-[0.92rem] leading-relaxed text-white/65">{c.phoneText}</p>
            </div>
            <StoreBadges height={52} className="shrink-0" />
          </div>
        </div>
      </section>

      <section aria-labelledby="desktop-gains" className="relative pb-14">
        <div className="container-page grid gap-6 lg:grid-cols-2">
          <div className="surface rounded-2xl p-6 sm:p-8">
            <h2 id="desktop-gains" className="text-[1.15rem] font-semibold text-white">
              {c.gainsHeading}
            </h2>
            <CheckList items={c.gains} tone="brand" className="mt-4" />
          </div>
          <div className="surface rounded-2xl p-6 sm:p-8">
            <h2 className="text-[1.15rem] font-semibold text-white">{c.goodHeading}</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[0.95rem] leading-relaxed text-white/65 marker:text-white/30">
              {c.good.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id={STEPS_ID.all} aria-labelledby="desktop-install" className="relative scroll-mt-28 pb-24">
        <div className="container-page">
          <h2 id="desktop-install" className="text-[1.3rem] font-semibold text-white">
            {c.installHeading}
          </h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {(["chromium", "safari"] as const).map((key) => {
              const way = c.ways[key];
              return (
                <div key={key} id={key === "chromium" ? STEPS_ID.chromium : STEPS_ID.safari} className="surface scroll-mt-28 rounded-2xl p-6">
                  <h3 className="text-[1.02rem] font-semibold text-white">{way.heading}</h3>
                  {way.note && <p className="mt-1 text-[0.82rem] text-white/50">{way.note}</p>}
                  <ol className="mt-4 space-y-3">
                    {way.steps.map((step, i) => (
                      <li key={step} className="flex gap-3">
                        <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/15 text-[0.75rem] font-semibold text-brand-soft">
                          {i + 1}
                        </span>
                        <span className="pt-0.5 text-[0.92rem] leading-snug text-white/80">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
