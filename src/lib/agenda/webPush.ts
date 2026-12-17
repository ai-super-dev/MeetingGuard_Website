import type { Lang } from "@/lib/routes";
import { mayNotify } from "./computerNotifications";
import { WEB_PUSH_KEY } from "./config";

/*
 * Notifications with the app window closed (S8): the browser's web push. The
 * server sends them (Dusko's push functions); this side only registers this
 * browser with the account and removes it again.
 *
 * Contract with the server (C:\deliver\desktop-plan\S8-web-push-for-Dusko.md):
 * - registerWebPush   { installationId, subscription: { endpoint, keys: { p256dh, auth } }, appVersion, language }
 * - unregisterWebPush { installationId }
 * - each push's data: { title, body, url, tag, requireInteraction? } (public/sw.js shows it)
 *
 * Off until the build has NEXT_PUBLIC_WEB_PUSH_KEY (the server's public key):
 * without it nothing here runs, and the open window's own notifications work
 * as before.
 */

const ID_KEY = "mg-installation-id";
const SENT_KEY = "mg-web-push-sent";
/** Set while this browser still holds a push address that a sign-out or switch-off could not remove. */
const FORGET_KEY = "mg-web-push-forget";
const CALL_MS = 15_000;

export function webPushReady(): boolean {
  return !!WEB_PUSH_KEY && typeof window !== "undefined" && window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window;
}

/** A random id for this browser, kept here (the server stores one record per installation). */
function installationId(): string {
  try {
    const saved = localStorage.getItem(ID_KEY);
    if (saved && /^[A-Za-z0-9_-]{8,64}$/.test(saved)) return saved;
  } catch {}
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const id = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  try {
    localStorage.setItem(ID_KEY, id);
  } catch {}
  return id;
}

/** The server's public key (base64url) as the bytes the browser asks for. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function sessionGet(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function sessionSet(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {}
}

function localGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function localSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

async function workerRegistration() {
  try {
    return (await navigator.serviceWorker.getRegistration("/")) ?? null;
  } catch {
    return null;
  }
}

async function call(name: string, data: unknown) {
  const r = await import("./firebase");
  return r.callFunction(name, data, CALL_MS);
}

/**
 * Registers this browser for the signed-in account (once per session, or when
 * the language or the subscription changed). Switched off here or not allowed
 * by the browser: removes it instead.
 */
export async function syncWebPush(uid: string, lang: Lang): Promise<void> {
  if (!webPushReady()) return;
  if (!mayNotify()) return forgetWebPush();
  // an address a sign-out could not remove is dropped before this account registers a new one
  await retryForgetWebPush();
  const reg = await workerRegistration();
  if (!reg) return;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(WEB_PUSH_KEY) }));
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;
  const marker = `${uid}|${lang}|${json.endpoint}`;
  if (sessionGet(SENT_KEY) === marker) return;
  await call("registerWebPush", {
    installationId: installationId(),
    subscription: { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } },
    appVersion: "web",
    language: lang,
  });
  sessionSet(SENT_KEY, marker);
}

/** Removes this browser from the account and stops its subscription (switch off, sign-out). */
export async function forgetWebPush(): Promise<void> {
  if (!webPushReady()) return;
  sessionSet(SENT_KEY, null);
  // marked first, so a window closed in the middle still drops the address next time (retryForgetWebPush)
  localSet(FORGET_KEY, "1");
  // first this browser's own address, which works offline: a push to a removed address never shows,
  // and the push service then tells the server it is gone (404/410), so the server drops the device
  await dropSubscription();
  try {
    await call("unregisterWebPush", { installationId: installationId() });
  } catch {
    // offline or signed out already: the address is gone (or dropped later by retryForgetWebPush), the server learns it at its next send
  }
}

let retrying: Promise<void> | null = null;

/**
 * A sign-out or switch-off that could not remove this browser's address (no
 * connection, window closed in time): tried again when the app opens or the
 * connection comes back. Needs no account, so it also works after a sign-out.
 */
export function retryForgetWebPush(): Promise<void> {
  if (!webPushReady() || localGet(FORGET_KEY) !== "1") return Promise.resolve();
  // one try at a time: a second one could otherwise drop the address a new registration just made
  retrying ??= dropSubscription()
    .then(() => undefined)
    .finally(() => {
      retrying = null;
    });
  return retrying;
}


/** Ends this browser's push subscription; true when none is left. */
async function dropSubscription(): Promise<boolean> {
  const reg = await workerRegistration();
  if (!reg) return false;
  const sub = await reg.pushManager.getSubscription().catch(() => undefined);
  if (sub === undefined) return false;
  const gone = !sub || (await sub.unsubscribe().catch(() => false));
  if (gone) localSet(FORGET_KEY, null);
  return gone;
}
