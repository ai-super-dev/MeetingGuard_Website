/*
 * Notifications on this computer (S8): one switch per browser, kept in this
 * browser only, like the alerts' own memory (mg-alerts:<uid>). It does not
 * change the account's alert settings, which the phone shares.
 *
 * Shown only when the browser has allowed notifications for the site AND the
 * switch is on (on by default, so allowing them in the alerts bar is enough).
 */

const KEY = "mg-computer-notifications";

export type Permission = "granted" | "denied" | "default" | "unsupported";

export function permission(): Permission {
  if (typeof window === "undefined" || typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

/** The switch on this computer (on unless it was turned off here). */
export function switchOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

const listeners = new Set<() => void>();

export function setSwitch(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {}
  listeners.forEach((l) => l());
}

/** Something that shows the switch or the permission reads them again. */
export function onChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function changed() {
  listeners.forEach((l) => l());
}

/** A notification may be shown now: allowed by the browser and switched on here. */
export function mayNotify(): boolean {
  return permission() === "granted" && switchOn();
}

/**
 * The tags the page and the server both use, so the same alert shown by the
 * open window and by a server push is one notification, not two.
 */
export const notificationTag = {
  meeting: (meetingId: string, start: number) => `meeting:${meetingId}:${start}`,
  request: (matterId: string) => `request:${matterId}`,
};

type ShowOptions = {
  body: string;
  icon: string;
  tag: string;
  lang: string;
  requireInteraction?: boolean;
  /** The page a click opens (public/sw.js); without it the click brings the app forward (or opens this page again). */
  url?: string;
  /** Only when the browser has no service worker here: what a click on the plain notification does. */
  onClick?: () => void;
};

/** Shows and closes run one after the other, so closing an older alert never takes the newer one with the same tag. */
let queue: Promise<unknown> = Promise.resolve();
function inOrder(work: () => Promise<void>): Promise<void> {
  const next = queue.then(work).catch(() => {});
  queue = next;
  return next;
}

async function worker(): Promise<ServiceWorkerRegistration | undefined> {
  if (!("serviceWorker" in navigator)) return undefined;
  const reg = await navigator.serviceWorker.getRegistration("/").catch(() => undefined);
  return reg?.active ? reg : undefined;
}

/**
 * Shows a notification through the service worker, the way the server's push shows it: with the
 * same tag the browser then keeps one of them. A notification from the page itself and one from
 * the worker never replace each other, even with the same tag, so the open app and the server
 * would show the same alert twice. A click goes through public/sw.js. Without a worker: a plain
 * notification from the page. Returns that plain one (to close it later), else null.
 */
export function showNotification(title: string, { url, onClick, ...options }: ShowOptions): Promise<Notification | null> {
  let plain: Notification | null = null;
  return inOrder(async () => {
    const reg = await worker();
    if (reg) {
      try {
        await reg.showNotification(title, { ...options, data: url ? { url } : { url: location.pathname + location.search, focus: true } });
        return;
      } catch {
        // the worker could not show it: the page shows it below
      }
    }
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      onClick?.();
      n.close();
    };
    plain = n;
  }).then(() => plain);
}

/** Closes the notification with this tag (also the server's push for it: they are one notification). */
export function closeNotification(tag: string): Promise<void> {
  return inOrder(async () => {
    const reg = await worker();
    if (reg) for (const n of await reg.getNotifications({ tag })) n.close();
  });
}
