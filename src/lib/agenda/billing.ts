import type { Lang } from "@/lib/routes";

/*
 * The Plans button (M18, docs/v2/M18-DESIGN.md section 6 in the app repo): web
 * purchases happen on the payment page, pay.meetingguard.ai, never in the
 * agenda. The server's callable billingHandoff (signed in) returns that page's
 * address with a one-time code ({ url, expiresAt }; single use, valid 2
 * minutes), so it is called on every click and the address never carries the
 * uid or the plan.
 *
 * In a tab the new tab is opened right on the click (no popup blocker) and gets
 * its address when the code arrives. In the installed desktop app the page must
 * open in the normal browser, so the link is opened once the code is there (the
 * click still counts for a few seconds) and the browser takes it out of the app.
 */

export type PlansFailure = "offline" | "busy" | "unavailable" | "failed";

const CALL_MS = 15_000;
const PAY_ORIGIN = "https://pay.meetingguard.ai";

function installedApp(): boolean {
  try {
    return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

/** Only the payment page is opened, whatever the answer says. */
function payUrl(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const url = (value as { url?: unknown }).url;
  if (typeof url !== "string") return null;
  try {
    return new URL(url).origin === PAY_ORIGIN ? url : null;
  } catch {
    return null;
  }
}

function failureOf(error: unknown): PlansFailure {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code.endsWith("resource-exhausted")) return "busy";
  if (code.endsWith("failed-precondition")) return "unavailable";
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  if (code.endsWith("unavailable") || code.endsWith("deadline-exceeded")) return "offline";
  return "failed";
}

/** Opens the payment page for the signed-in account; null when it opened, else why not. Call it right on the click. */
export async function openPlans(lang: Lang): Promise<PlansFailure | null> {
  if (navigator.onLine === false) return "offline";
  const app = installedApp();
  // a tab: the new tab now, while the click counts; its address follows
  const waiting = app ? null : window.open("", "_blank");
  try {
    const { callFunction } = await import("./firebase");
    const url = payUrl(await callFunction("billingHandoff", { language: lang }, CALL_MS));
    if (!url) throw new Error("no payment page address");
    if (waiting && !waiting.closed) {
      waiting.opener = null;
      waiting.location.replace(url);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
    return null;
  } catch (error) {
    waiting?.close();
    return failureOf(error);
  }
}
