/*
 * The header's Download button goes to the store badges at the end of the
 * home page without adding "#download" to the address. On the home page it
 * scrolls there; on another page it opens the home page, which then scrolls
 * there itself (a note in sessionStorage tells it to).
 */

/** The id of the store badges section on the home page. */
export const DOWNLOAD_ID = "download";

const PENDING = "mg-go-download";

/**
 * Scrolls to the download section if this page has one; otherwise leaves the
 * note for the home page. The Desktop app page has its own download section
 * (the install button for this computer): Download presses that button, so it
 * never sends the visitor away from the page.
 */
export function goToDownload() {
  const target = document.getElementById(DOWNLOAD_ID);
  if (target) {
    target.scrollIntoView();
    target.querySelector<HTMLElement>("[data-download-primary]")?.click();
    return;
  }
  try {
    sessionStorage.setItem(PENDING, "1");
  } catch {}
}

/** True once if another page asked the home page to open at the badges. */
export function takePendingDownload() {
  try {
    if (!sessionStorage.getItem(PENDING)) return false;
    sessionStorage.removeItem(PENDING);
    return true;
  } catch {
    return false;
  }
}
