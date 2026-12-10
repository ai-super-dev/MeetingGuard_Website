"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { MonitorDown, RefreshCw } from "lucide-react";
import { useA } from "@/lib/agenda/i18n";
import { Button, Dialog } from "./ui";

/*
 * The desktop app (see src/lib/agenda/desktop.ts): the service worker for the
 * offline screen, the "Install the app" button and the "new version" banner.
 *
 * Chrome and Edge offer the install through `beforeinstallprompt`, which can
 * fire before React starts: INSTALL_CAPTURE_SCRIPT (in the page's head) keeps
 * that event on `window.__mgInstall` until this code takes it. Safari on a Mac
 * has no such event; it gets the steps for File, Add to Dock instead.
 */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type DesktopWindow = Window & { __mgInstall?: InstallEvent | null };

/** Runs in the page's head, before the app's scripts. */
export const INSTALL_CAPTURE_SCRIPT =
  'window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__mgInstall=e;window.dispatchEvent(new Event("mg-installable"))});';

type State = {
  /** Chrome or Edge can install it now. */
  canInstall: boolean;
  /** Safari on a Mac (17 or later): installed with File, Add to Dock. */
  safariDock: boolean;
  /** Running as the installed app. */
  installed: boolean;
  /** The server has a newer build than this page. */
  updateReady: boolean;
};

const INITIAL: State = { canInstall: false, safariDock: false, installed: false, updateReady: false };
let state = INITIAL;
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDesktopApp(): State {
  return useSyncExternalStore(subscribe, () => state, () => INITIAL);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Safari 17+ on a Mac (not an iPad, which also says "Macintosh" but has a touch screen). */
function isSafariOnMac() {
  const ua = navigator.userAgent;
  if (!/Macintosh/.test(ua) || navigator.maxTouchPoints > 1) return false;
  if (!/Safari\//.test(ua) || /Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua)) return false;
  const version = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
  return version >= 17;
}

/* ---------- the build of this page and of the server ---------- */

// Next writes the build id into every page's data as "b":"<id>"; in the page's
// inline scripts the quotes are escaped (\"b\":\"<id>\")
const BUILD_IN_HTML = /\\?"b\\?":\\?"([\w-]{6,})\\?"/;

function pageBuild(): string | null {
  for (const script of Array.from(document.scripts)) {
    const found = script.src ? null : BUILD_IN_HTML.exec(script.textContent ?? "");
    if (found) return found[1]!;
  }
  return null;
}

let lastCheck = 0;
const CHECK_EVERY_MS = 30 * 60_000;
const MIN_GAP_MS = 5 * 60_000;

/** Asks the server for this page again; a different build id means a deploy happened since it loaded. */
async function checkForUpdate() {
  if (state.updateReady || !navigator.onLine || Date.now() - lastCheck < MIN_GAP_MS) return;
  lastCheck = Date.now();
  const mine = pageBuild();
  if (!mine) return;
  try {
    const res = await fetch(window.location.pathname, { cache: "no-store", credentials: "same-origin" });
    if (!res.ok) return;
    const theirs = BUILD_IN_HTML.exec(await res.text())?.[1];
    if (theirs && theirs !== mine) set({ updateReady: true });
  } catch {
    // offline or blocked: ask again later
  }
}

let started = false;

/** Once per page load: the service worker, the install offer and the update check. */
function start() {
  if (started) return;
  started = true;
  const w = window as DesktopWindow;

  const installed = isStandalone();
  set({ installed, canInstall: !installed && !!w.__mgInstall, safariDock: !installed && isSafariOnMac() });

  window.addEventListener("mg-installable", () => set({ canInstall: !isStandalone() && !!w.__mgInstall }));
  window.addEventListener("appinstalled", () => {
    w.__mgInstall = null;
    set({ canInstall: false });
  });

  // only the built site (never `next dev`), and only where the browser allows it (https or localhost)
  if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // without it the agenda works the same; only the offline screen is missing
    });
  }

  if (process.env.NODE_ENV === "production") {
    // a window left open for days still hears about a new version
    window.setInterval(() => void checkForUpdate(), CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void checkForUpdate();
    });
    window.addEventListener("online", () => void checkForUpdate());
  }
}

/** Mounted once in the agenda's document. */
export function DesktopAppSetup() {
  useEffect(start, []);
  return null;
}

/** Opens the browser's own install window (Chrome or Edge, while `canInstall`); also used by the Desktop app page. */
export async function promptInstall() {
  const w = window as DesktopWindow;
  const event = w.__mgInstall;
  if (!event) return;
  // the browser's offer can be used once
  w.__mgInstall = null;
  set({ canInstall: false });
  try {
    await event.prompt();
    await event.userChoice;
  } catch {
    // closed or refused: Chrome offers it again on a later visit
  }
}

/** "Install the app", for the side menu on a computer: only where it can be installed and it is not open as the app. */
export function InstallAppButton() {
  const a = useA();
  const d = useDesktopApp();
  const [steps, setSteps] = useState(false);
  if (d.installed || (!d.canInstall && !d.safariDock)) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => (d.canInstall ? void promptInstall() : setSteps(true))}
        title={a.desktop.installHint}
        className="mb-3 flex w-full items-center gap-3 rounded-xl border border-[#4f8df9]/25 bg-[#4f8df9]/[0.08] px-3 py-2.5 text-left transition-colors hover:border-[#4f8df9]/45 hover:bg-[#4f8df9]/[0.14]"
      >
        <MonitorDown className="h-[18px] w-[18px] shrink-0 text-[color:color-mix(in_srgb,#4f8df9_75%,var(--color-white))]" aria-hidden />
        <span className="min-w-0 leading-tight">
          <span className="block text-[0.85rem] font-medium text-white/90">{a.desktop.install}</span>
          <span className="mt-0.5 block text-[0.72rem] text-white/50">{a.desktop.installHint}</span>
        </span>
      </button>
      {steps && <SafariSteps onClose={() => setSteps(false)} />}
    </>
  );
}

function SafariSteps({ onClose }: { onClose: () => void }) {
  const a = useA();
  const t = a.desktop;
  return (
    <Dialog
      title={t.safariTitle}
      onClose={onClose}
      size="sm"
      footer={
        <Button variant="primary" onClick={onClose} data-autofocus>
          {a.common.close}
        </Button>
      }
    >
      <p className="text-[0.88rem] leading-relaxed text-white/65">{t.safariLead}</p>
      <ol className="mt-4 space-y-3">
        {[t.safariStep1, t.safariStep2, t.safariStep3].map((step, i) => (
          <li key={i} className="flex gap-3">
            <span
              aria-hidden
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#4f8df9]/15 text-[0.75rem] font-semibold text-[color:color-mix(in_srgb,#4f8df9_75%,var(--color-white))]"
            >
              {i + 1}
            </span>
            <span className="pt-0.5 text-[0.88rem] leading-snug text-white/90">{step}</span>
          </li>
        ))}
      </ol>
    </Dialog>
  );
}

/** "A new version is ready", under the top bar, after a deploy while the page (or the app window) stayed open. */
export function UpdateBanner() {
  const a = useA();
  const { updateReady } = useDesktopApp();
  if (!updateReady) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 border-b border-[#4f8df9]/25 bg-[#4f8df9]/[0.08] px-4 py-2.5 text-[0.82rem] text-white/85 lg:px-8">
      <RefreshCw className="h-4 w-4 shrink-0 text-[color:color-mix(in_srgb,#4f8df9_75%,var(--color-white))]" aria-hidden />
      <span className="flex-1">{a.desktop.update}</span>
      <button type="button" className="font-semibold text-[color:color-mix(in_srgb,#4f8df9_80%,var(--color-white))] hover:underline" onClick={() => window.location.reload()}>
        {a.desktop.updateNow}
      </button>
    </div>
  );
}
