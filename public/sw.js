/*
 * The desktop app's service worker (registered by the agenda pages).
 *
 * It does as little as it can, so the site never gets stuck on an old copy:
 * - pages always come from the network; only when there is no connection
 *   does it show the offline screen (offline.html), which retries by itself;
 * - everything else (scripts, styles, Firebase) is left to the browser.
 *
 * scripts/stamp-sw.mjs writes the build's version into VERSION on every
 * build, so each deploy installs a fresh copy of the offline screen. A new
 * worker takes over at once: it never holds pages, so nothing can go stale.
 * The "new version" message in the agenda compares the page's build with the
 * server's (src/components/agenda/DesktopApp.tsx), not this worker.
 */
const VERSION = "dev";
const CACHE = `mg-offline-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const OFFLINE_FILES = [OFFLINE_URL, "/icons/desktop-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(OFFLINE_FILES.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("mg-offline-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } })),
    );
    return;
  }

  // the offline screen's own picture
  if (OFFLINE_FILES.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(url.pathname)) || Response.error()));
  }
});
