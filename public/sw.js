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
 *
 * Notifications with the window closed (S8): the server sends a web push with
 * { title, body, url, tag, requireInteraction }; this worker shows it, and a
 * click opens that page of the agenda in the app's window (or a new one).
 * The tag is the same one the open window uses (src/lib/agenda/
 * computerNotifications.ts), so one alert never shows twice.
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

/* ---------- Notifications with the window closed (S8) ---------- */

/** Only a page of this site may be opened; anything else opens the agenda. */
function safePath(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/app/";
}

function text(value, max) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = text(data.title, 120) || "Meeting Guard AI";
  const options = {
    body: text(data.body, 300),
    icon: "/icons/desktop-192.png",
    badge: "/icons/desktop-192.png",
    data: { url: safePath(data.url) },
    requireInteraction: data.requireInteraction === true,
  };
  const tag = text(data.tag, 200);
  if (tag) options.tag = tag;
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(safePath(event.notification.data && event.notification.data.url), self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        if (open.url !== target && "navigate" in open) {
          try {
            await open.navigate(target);
            return;
          } catch {
            // a window this worker does not control yet: open the page in a new one
          }
        } else {
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
