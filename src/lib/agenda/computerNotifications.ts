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
