"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BellRing } from "lucide-react";
import { changed, mayNotify, notificationTag, onChange, permission, setSwitch, showNotification, switchOn } from "@/lib/agenda/computerNotifications";
import { useA } from "@/lib/agenda/i18n";
import { assistantShown, useMatterList } from "@/lib/agenda/matters";
import { useAgenda } from "@/lib/agenda/store";
import { retryForgetWebPush, syncWebPush, webPushReady } from "@/lib/agenda/webPush";
import { useHref, useLang } from "@/lib/language";
import { splitPath } from "@/lib/routes";
import { isLeader } from "./MeetingAlerts";

/*
 * Notifications on this computer (S8), besides the meeting alerts (MeetingAlerts.tsx):
 * - "Requests: <title>: your answer is needed." when a request gets a new card
 *   while the window is in the background (as the phone's push says it);
 * - this browser registered for pushes with the window closed, once the
 *   server's key is in the build (src/lib/agenda/webPush.ts);
 * - the switch on the Profile page.
 */

const ICON = "/icons/app_icon.png";

/** In the agenda's document, next to the meeting alerts. Not on the sign-in page or a guest's invitation. */
export function ComputerNotifications() {
  const { path } = splitPath(usePathname());
  useForgetAgain();
  if (path === "/app/sign-in" || path === "/app/invite") return null;
  return <Watchers />;
}

/**
 * A sign-out or switch-off that could not remove this browser's push address
 * (offline): dropped when the app opens, also on the sign-in page, and when the
 * connection comes back.
 */
function useForgetAgain() {
  useEffect(() => {
    const retry = () => void retryForgetWebPush().catch(() => undefined);
    retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);
}

/** Reads the switch and the browser's permission again whenever they may have changed. */
function subscribe(listener: () => void) {
  const off = onChange(listener);
  window.addEventListener("focus", listener);
  return () => {
    off();
    window.removeEventListener("focus", listener);
  };
}

const snapshot = () => `${permission()}|${switchOn() ? "on" : "off"}`;

function useNotifyState() {
  const [perm, sw] = useSyncExternalStore(subscribe, snapshot, () => "default|on").split("|");
  return { perm: perm as ReturnType<typeof permission>, on: sw === "on" };
}

function Watchers() {
  const s = useAgenda();
  const lang = useLang();
  const uid = s.user?.uid;
  const state = useNotifyState();

  // the browser's address for pushes follows the account, the language, the permission and the switch
  useEffect(() => {
    if (!uid) return;
    void syncWebPush(uid, lang).catch(() => {
      // not registered this time: the open window still notifies; the next visit tries again
    });
  }, [uid, lang, state.perm, state.on]);

  return uid && assistantShown() ? <RequestWatcher uid={uid} /> : null;
}

function RequestWatcher({ uid }: { uid: string }) {
  const list = useMatterList(uid);
  const a = useA();
  const lang = useLang();
  const href = useHref();
  const router = useRouter();
  const seen = useRef<Map<string, number> | null>(null);
  const latest = useRef({ a, lang, href, router });
  useEffect(() => {
    latest.current = { a, lang, href, router };
  });

  useEffect(() => {
    if (list.state !== "ready") return;
    const before = seen.current;
    seen.current = new Map(list.value.map((m) => [m.id, m.pendingApprovals]));
    // the first read after the page loads: what already waits is on the page, it is not news
    if (!before) return;
    const fresh = list.value.filter((m) => m.pendingApprovals > (before.get(m.id) ?? 0));
    if (!fresh.length || !mayNotify()) return;
    // in front: the page shows it; several windows: only the one that rings the alerts
    if ((!document.hidden && document.hasFocus()) || !isLeader()) return;
    const { a: dict, lang: l, href: link, router: nav } = latest.current;
    for (const m of fresh) {
      const title = m.title.trim().slice(0, 120) || dict.dashboard.requests.title;
      const page = link(`/app/assistant?m=${encodeURIComponent(m.id)}`);
      // the same notification as the server's push for this request (same tag): one, not two
      showNotification(dict.desktop.requestHeading, {
        body: dict.desktop.requestNeedsYou(title),
        icon: ICON,
        tag: notificationTag.request(m.id),
        lang: l,
        url: page,
        onClick: () => nav.push(page),
      }).catch(() => {
        // the browser refused it (for example a closed permission): nothing else to do
      });
    }
  }, [list]);

  return null;
}

/** Profile > Alerts: notifications on this computer, on or off (this browser only). */
/** Chrome or Edge (and other Chromium browsers): pushes with the app closed need the browser running in the background. */
function chromium() {
  return typeof navigator !== "undefined" && /\b(Chrome|Chromium|Edg)\//.test(navigator.userAgent);
}

export function ComputerNotificationsSetting() {
  const a = useA();
  const t = a.desktop;
  const { perm, on: switchedOn } = useNotifyState();
  const on = perm === "granted" && switchedOn;
  const locked = perm === "unsupported" || perm === "denied";
  const text =
    perm === "unsupported"
      ? t.notifyUnsupported
      : perm === "denied"
        ? t.notifyBlocked
        : on
          ? t.notifyOn(assistantShown(), webPushReady())
          : perm === "granted"
            ? t.notifyOff
            : t.notifyAsk;

  const toggle = async () => {
    if (on) return setSwitch(false);
    if (perm === "default") {
      await Notification.requestPermission().catch(() => undefined);
      setSwitch(true);
      changed();
      return;
    }
    setSwitch(true);
  };

  return (
    <div className="surface mt-3 flex items-center gap-4 rounded-2xl px-5 py-4 sm:px-6" data-computer-notifications>
      <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-white/75 [&>svg]:h-[18px] [&>svg]:w-[18px]">
        <BellRing />
      </span>
      <span className="min-w-0 flex-1">
        <span id="computer-notifications-label" className="block text-[0.95rem] font-medium">
          {t.notifyTitle}
        </span>
        <span className="block text-[0.82rem] leading-snug text-white/55" data-computer-notifications-text>
          {text}
        </span>
        {on && webPushReady() && (
          <span className="mt-1 block text-[0.78rem] leading-snug text-white/45" data-computer-notifications-hint>
            {t.notifyHint(chromium())}
          </span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="computer-notifications-label"
        disabled={locked}
        onClick={() => void toggle()}
        // the look of the agenda's Switch (components/agenda/form.tsx), which has no locked state
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? "bg-inverse" : "bg-white/15"}`}
      >
        <span aria-hidden className={`absolute top-1 h-4 w-4 rounded-full transition-all ${on ? "left-5 bg-on-inverse" : "left-1 bg-white/70"}`} />
      </button>
    </div>
  );
}
