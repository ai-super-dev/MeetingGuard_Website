"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, MonitorDown } from "lucide-react";
import { DesktopAppSetup, promptInstall, useDesktopApp } from "@/components/agenda/DesktopApp";
import { desktopAppContent, STEPS_ID, type DesktopOs } from "@/content/desktopApp";
import { localize, type Lang } from "@/lib/routes";
import { siteConfig } from "@/lib/site";

/*
 * The Desktop app page's install button. It follows the visitor's computer:
 * "Install for Windows" or "Install for Mac". In Chrome or Edge it opens the
 * browser's own install window right here (the page links the app's manifest);
 * in Safari, or where the browser has no offer yet, it goes to the steps
 * further down the page. The prerendered HTML has the Windows button, which
 * links to the steps, so the page works and is indexed before scripts run.
 */

type Visitor = {
  os: DesktopOs | "phone" | "other";
  firefox: boolean;
  safari: boolean;
};

const PRERENDER: Visitor = { os: "windows", firefox: false, safari: false };
let cached: Visitor | null = null;

function detect(): Visitor {
  if (cached) return cached;
  const ua = navigator.userAgent;
  const hint = (navigator as Navigator & { userAgentData?: { platform?: string; mobile?: boolean } }).userAgentData;
  const phone = hint?.mobile === true || /android|iphone|ipod|ipad/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const platform = hint?.platform ?? "";
  const os: Visitor["os"] = phone ? "phone" : /windows/i.test(platform) || /windows/i.test(ua) ? "windows" : /mac/i.test(platform) || /macintosh/i.test(ua) ? "mac" : "other";
  const firefox = /firefox|fxios/i.test(ua);
  const safari = /safari\//i.test(ua) && !/chrome|chromium|crios|edg|opr|firefox|fxios/i.test(ua);
  cached = { os, firefox, safari };
  return cached;
}

const noop = () => () => {};

function useVisitor(): Visitor {
  return useSyncExternalStore(noop, detect, () => PRERENDER);
}

/** Scrolls to one way of installing and outlines it for a moment. */
function showSteps(id: string) {
  const card = document.getElementById(id);
  if (!card) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  card.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
  card.animate?.(
    [{ boxShadow: "0 0 0 2px rgba(10, 142, 249, 0.85)" }, { boxShadow: "0 0 0 2px rgba(10, 142, 249, 0)" }],
    { duration: 1800, delay: still ? 0 : 400, easing: "ease-out" },
  );
}

const primaryClass =
  "inline-flex h-12 items-center gap-2.5 rounded-xl bg-inverse px-6 text-[0.95rem] font-semibold text-on-inverse transition hover:bg-inverse-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand";
const secondaryClass =
  "inline-flex h-12 items-center gap-2 rounded-xl border border-white/15 px-5 text-[0.92rem] font-medium text-white/85 transition hover:border-white/30 hover:text-white";

export function DesktopInstall({ lang }: { lang: Lang }) {
  const c = desktopAppContent[lang];
  const v = useVisitor();
  const d = useDesktopApp();
  const webApp = siteConfig.agendaOpen && (
    <Link href={localize("/app", lang)} className={secondaryClass}>
      {c.open}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );

  let body;
  if (d.installed) {
    body = (
      <>
        <div className="flex flex-wrap items-center gap-3">{webApp}</div>
        <p className="mt-3 text-[0.85rem] text-white/55">{c.installedNote}</p>
      </>
    );
  } else if (v.os === "phone") {
    body = <p className="max-w-[46ch] text-[0.92rem] leading-relaxed text-white/70">{c.onPhone}</p>;
  } else if (v.firefox) {
    body = (
      <>
        <div className="flex flex-wrap items-center gap-3">{webApp}</div>
        <p className="mt-3 max-w-[52ch] text-[0.85rem] leading-relaxed text-white/55">{c.firefox}</p>
      </>
    );
  } else {
    const os: DesktopOs = v.os === "mac" ? "mac" : "windows";
    const other: DesktopOs = os === "mac" ? "windows" : "mac";
    const steps = v.safari ? STEPS_ID.safari : STEPS_ID.chromium;
    body = (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`#${steps}`}
            data-download-primary
            onClick={(e) => {
              e.preventDefault();
              if (d.canInstall) void promptInstall();
              else showSteps(steps);
            }}
            className={primaryClass}
          >
            <MonitorDown className="h-5 w-5" aria-hidden />
            {c.install[os]}
          </a>
          {webApp}
        </div>
        <p className="mt-3 text-[0.82rem] text-white/50">{c.installNote}</p>
        <a
          href={`#${STEPS_ID.all}`}
          onClick={(e) => {
            e.preventDefault();
            showSteps(other === "mac" ? STEPS_ID.safari : STEPS_ID.chromium);
          }}
          className="mt-1.5 inline-block text-[0.82rem] text-brand-soft underline-offset-4 hover:underline"
        >
          {c.other[os]}
        </a>
      </>
    );
  }

  return (
    <div className="mt-8">
      <DesktopAppSetup />
      {body}
    </div>
  );
}
