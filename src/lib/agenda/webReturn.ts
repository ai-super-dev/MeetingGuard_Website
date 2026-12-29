/*
 * Sign-ins that leave the site and come back (W4): the Outlook mailbox for
 * Requests (matterMailbox) and the calendar and task sync (syncConnect). The
 * server sends the browser back to the page it was asked from, with the result
 * after a "#", which never reaches a server log.
 *
 * The page must pass the server's own rule (functions/src/webReturn.ts,
 * isWebAppPage): https, the live site or staging, a path under /app/ or
 * /es/app/, plain characters only, no "?" or "#", at most 512 characters.
 * Anywhere else (a computer of our own, a preview) there is no page to come
 * back to, so these sign-ins are not offered there.
 */

const ORIGINS = ["https://meetingguard.ai", "https://staging.meetingguard.ai"];
const PLAIN_PATH = /^\/(es\/)?app\/[A-Za-z0-9/_.~-]*$/;

/** Whether the server accepts `address` as the page to come back to. */
export function isWebAppPage(address: string): boolean {
  if (address.length > 512) return false;
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return false;
  }
  return ORIGINS.includes(url.origin) && url.href === address && !url.search && !url.hash && PLAIN_PATH.test(url.pathname);
}

/** This page, as the address a sign-in comes back to; null where the server would refuse it. */
export function returnToHere(): string | null {
  if (typeof window === "undefined") return null;
  const here = `${window.location.origin}${window.location.pathname}`;
  return isWebAppPage(here) ? here : null;
}

/**
 * The result a sign-in came back with ("#mailbox=pending&completion=..." or
 * "#sync=error&reason=..."), or null. Only reads: clearReturn takes it out
 * of the address, so a reload or a shared link never uses it again.
 */
export function readReturn(key: "mailbox" | "sync"): URLSearchParams | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  return params.has(key) ? params : null;
}

/** Takes the "#..." part out of the address, keeping the page and its "?" part. */
export function clearReturn() {
  if (typeof window === "undefined" || !window.location.hash) return;
  const url = new URL(window.location.href);
  url.hash = "";
  window.history.replaceState(window.history.state, "", url.href.replace(/#$/, ""));
}

/** Only these strings come back from the server: anything else is read as a failure. */
export const COMPLETION = { mailbox: /^[0-9a-f]{32}$/, sync: /^[A-Za-z0-9_-]{43}$/ } as const;
