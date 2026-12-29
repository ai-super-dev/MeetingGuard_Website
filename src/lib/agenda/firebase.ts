/*
 * The connection to the app's Firebase project: sign-in, live records and
 * writes, under the same server rules as the app. Loaded only when the site is
 * built with a Firebase config (see config.ts), and only on agenda pages.
 */

import { getApp, getApps, initializeApp } from "firebase/app";
import { getToken as getAppCheckToken, initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import {
  connectAuthEmulator,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  OAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCustomToken,
  updateProfile,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type AuthProvider,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  initializeFirestore,
  limit,
  memoryLocalCache,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  updateDoc,
  where,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { APPCHECK_SITE_KEY, EMULATOR_HOST, FIREBASE_CONFIG, FUNCTIONS_REGION } from "./config";
import type { User } from "./types";

const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);

/*
 * App Check, before anything calls the server, so the first call already
 * carries a token. Only when the build has a site key (off by default). On
 * localhost the SDK uses a debug token instead: it prints one in the console,
 * to add once in Firebase console > App Check > Manage debug tokens. No debug
 * token is ever built into the site.
 */
let appCheck: AppCheck | null = null;
if (APPCHECK_SITE_KEY && !EMULATOR_HOST && typeof window !== "undefined") {
  if (["localhost", "127.0.0.1"].includes(window.location.hostname)) {
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }
  try {
    appCheck = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
  } catch {
    // already set up (a second load of this module): the first one stays
  }
}

const auth = getAuth(app);
const functions = getFunctions(app, FUNCTIONS_REGION);

function createDb(): Firestore {
  try {
    return initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: memoryLocalCache() });
  } catch {
    return getFirestore(app);
  }
}
const db = createDb();

if (EMULATOR_HOST) {
  connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, EMULATOR_HOST, 8080);
  connectFunctionsEmulator(functions, EMULATOR_HOST, 5001);
}

type Raw = Record<string, unknown>;

/* ---------- Streams (HTTP functions) ---------- */

/** A stream that could not start (no answer, or not a 200): the caller may ask the whole answer instead. */
export class StreamUnavailable extends Error {
  readonly code = "stream_unavailable";
}

/**
 * A POST to one of the app's HTTP functions (matterStream), signed in as the
 * app does it (the Firebase ID token as Bearer, the App Check token when this
 * build has one), read as newline-delimited JSON: every line goes to `onLine`
 * as it arrives. A character split between two chunks is kept until its end.
 */
export async function postLines(name: string, body: unknown, onLine: (line: unknown) => void, signal?: AbortSignal): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw Object.assign(new Error("unauthenticated"), { code: "unauthenticated", details: { reason: "unauthenticated" } });
  const headers: Record<string, string> = { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` };
  if (appCheck) {
    try {
      headers["X-Firebase-AppCheck"] = (await getAppCheckToken(appCheck)).token;
    } catch {
      // the server decides whether a call without it is accepted
    }
  }
  const base = EMULATOR_HOST ? `http://${EMULATOR_HOST}:5001/${FIREBASE_CONFIG.projectId}/${FUNCTIONS_REGION}` : `https://${FUNCTIONS_REGION}-${FIREBASE_CONFIG.projectId}.cloudfunctions.net`;
  let res: Response;
  try {
    res = await fetch(`${base}/${name}`, { method: "POST", headers, body: JSON.stringify(body), signal, cache: "no-store" });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new StreamUnavailable("fetch_failed");
  }
  if (!res.ok) throw new StreamUnavailable(`http_${res.status}`);
  const emit = (line: string) => {
    const text = line.trim();
    if (!text) return;
    try {
      onLine(JSON.parse(text));
    } catch {
      // a line that is not JSON is skipped, as the app's LineReader does
    }
  };
  if (!res.body) {
    (await res.text()).split("\n").forEach(emit);
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    rest += decoder.decode(value, { stream: true });
    let at = rest.indexOf("\n");
    while (at >= 0) {
      emit(rest.slice(0, at));
      rest = rest.slice(at + 1);
      at = rest.indexOf("\n");
    }
  }
  emit(rest + decoder.decode());
}

/** Firestore dates in old documents become ISO strings, so everything else sees plain JSON. */
function plain(value: unknown): unknown {
  if (value && typeof (value as { toDate?: unknown }).toDate === "function" && typeof (value as { seconds?: unknown }).seconds === "number") {
    return (value as { toDate(): Date }).toDate().toISOString();
  }
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  return value;
}

const plainDoc = (data: DocumentData) => plain(data) as Raw;

// as on the server: Google and Apple accounts count as verified without the email check
const TRUSTED_PROVIDERS = ["google.com", "apple.com"];

function toUser(u: FirebaseUser): User {
  // a Microsoft account signs in with a token from the app's server, so Firebase lists no provider for it (the app reads it the same way)
  const listed = u.providerData.map((p) => p.providerId);
  const providers = listed.length ? listed : ["microsoft.com"];
  return { uid: u.uid, name: u.displayName || (u.email ?? "").split("@")[0], email: u.email ?? "", providers, verified: u.emailVerified || providers.some((p) => TRUSTED_PROVIDERS.includes(p)) };
}

/* ---------- Sign in ---------- */

const googleProvider = () => new GoogleAuthProvider();
function appleProvider() {
  const p = new OAuthProvider("apple.com");
  p.addScope("email");
  p.addScope("name");
  return p;
}

export const onUser = (listener: (user: User | null) => void) => onAuthStateChanged(auth, (u) => listener(u ? toUser(u) : null));
/**
 * Loads the sign-in helper frame (Google's api.js and the frame on the auth
 * domain) before any click. The sign-in window must open the moment the
 * button is clicked: opened after those downloads (about 3 s on a first
 * visit) it is treated as unrequested and blocked, by the browser and more so
 * by ad blockers. Firebase has no public call for this (getRedirectResult
 * skips the frame when no redirect is pending), so the resolver's own loader
 * is used; if a Firebase update renames it, sign-in still works as before.
 */
export async function prepareSignIn() {
  type Loader = (a: unknown) => Promise<unknown>;
  const resolver = (auth as unknown as { _popupRedirectResolver?: { _initialize?: Loader; _originValidation?: Loader } })._popupRedirectResolver;
  await Promise.allSettled([resolver?._initialize?.(auth), resolver?._originValidation?.(auth)]);
}

/** Google and Apple create the account on a first sign-in, as in the app; its records follow (createAccountRecords). */
async function popupSignIn(provider: AuthProvider) {
  await signInWithPopup(auth, provider);
}

export const signInGoogle = () => popupSignIn(googleProvider());
export const signInApple = () => popupSignIn(appleProvider());
/* ---------- Continue with Microsoft (the app's microsoftSignIn function) ---------- */

const MICROSOFT_CALL_MS = 20_000;

/**
 * The app's server checks Microsoft's id_token and answers with a sign-in token
 * for the same account as in the app, or for a new one, as the app does.
 */
async function microsoftToken(m: { idToken: string; nonce: string }) {
  const call = httpsCallable<unknown, { customToken: string; uid: string }>(functions, "microsoftSignIn", { timeout: MICROSOFT_CALL_MS });
  return (await call({ idToken: m.idToken, nonce: m.nonce })).data;
}

export async function signInMicrosoft(m: { idToken: string; nonce: string }) {
  await signInWithCustomToken(auth, (await microsoftToken(m)).customToken);
}

/** Before deletion: a fresh sign-in to the same account. Another Microsoft account is refused, never a switch. */
export async function reauthenticateMicrosoft(m: { idToken: string; nonce: string }) {
  const user = auth.currentUser;
  if (!user) throw new Error("Nobody is signed in");
  const answer = await microsoftToken(m);
  if (answer.uid !== user.uid) throw Object.assign(new Error("Another Microsoft account"), { code: "auth/user-mismatch" });
  await signInWithCustomToken(auth, answer.customToken);
}

export const signInPassword = (email: string, password: string) => signInWithEmailAndPassword(auth, email, password).then(() => undefined);

/** A new email account, as the app creates one: the name, then the verification email (it may fail without stopping the sign-up). */
export async function createPasswordAccount(name: string, email: string, password: string, lang: "en" | "es") {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: name }).catch(() => {});
  auth.languageCode = lang;
  await sendEmailVerification(user).catch(() => {});
  // the session already carries the name for the first records
  await user.reload().catch(() => {});
}

/** Sends the verification email again (the setup card and Profile). */
export async function resendVerification(lang: "en" | "es") {
  const user = auth.currentUser;
  if (!user) throw new Error("Nobody is signed in");
  auth.languageCode = lang;
  await sendEmailVerification(user);
}

/** Reads the account again, so a verification done in the email shows here. */
export async function refreshUser(): Promise<User | null> {
  const user = auth.currentUser;
  if (!user) return null;
  await user.reload();
  await user.getIdToken(true).catch(() => {});
  return toUser(user);
}
export const sendReset = (email: string) => sendPasswordResetEmail(auth, email);
export const signOut = () => firebaseSignOut(auth);

/** The server requires a recent sign-in before an account is deleted. */
export async function reauthenticate(password?: string) {
  const user = auth.currentUser;
  if (!user) throw new Error("Nobody is signed in");
  const providers = user.providerData.map((p) => p.providerId);
  if (providers.includes("apple.com")) await reauthenticateWithPopup(user, appleProvider());
  else if (providers.includes("google.com")) await reauthenticateWithPopup(user, googleProvider());
  else await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? "", password ?? ""));
}

export async function deleteAccount() {
  await httpsCallable(functions, "deleteAccount")({ confirm: true });
  await firebaseSignOut(auth);
}

/* ---------- Zoom links (the app's server functions) ---------- */

const ZOOM_CALL_MS = 20_000;

const callZoom = async <T>(name: string, data: unknown) => (await httpsCallable<unknown, T>(functions, name, { timeout: ZOOM_CALL_MS })(data)).data;

/** Whether the server's Zoom integration is set up. */
export const zoomStatus = () => callZoom<{ configured?: unknown }>("zoomStatus", {}).then((r) => r.configured === true);
/** Creates the Zoom meeting of a saved meeting; the server writes the link into it. */
export const zoomCreate = (meetingId: string) => callZoom<unknown>("zoomCreateMeeting", { meetingId });
/** Updates the Zoom meeting after its title, time or length changed. */
export const zoomSync = (meetingId: string) => callZoom<unknown>("zoomSyncMeeting", { meetingId });
/** Deletes the Zoom meeting of a deleted meeting. */
export const zoomDelete = (zoomMeetingId: string) => callZoom<unknown>("zoomDeleteMeeting", { meetingId: null, zoomMeetingId });

/* ---------- WhatsApp assistant (the app's server functions) ---------- */

/** `displayNumber` / `deepLink` (https://wa.me/<digits>): the bot's number, when the server has one. */
export type WhatsAppStatus = { enabled: boolean; linked: boolean; linkedLast4: string | null; displayNumber: string | null; deepLink: string | null };

const strOrNull = (v: unknown) => (typeof v === "string" && v ? v : null);

/** Whether the bot is set up and this account's phone is linked. */
export async function whatsappStatus(): Promise<WhatsAppStatus> {
  const r = (await httpsCallable<unknown, Raw>(functions, "whatsappLinkStatus", { timeout: 10_000 })({})).data;
  const deepLink = strOrNull(r.deepLink);
  return {
    enabled: r.enabled === true,
    linked: r.linked === true,
    linkedLast4: strOrNull(r.linkedLast4),
    displayNumber: strOrNull(r.displayNumber),
    deepLink: deepLink && /^https:\/\/wa\.me\/\d+$/.test(deepLink) ? deepLink : null,
  };
}

/** W4: a one-time code (6 digits, 10 minutes) the user sends to the bot from WhatsApp; a new code replaces the old one. */
export async function whatsappLinkStart(): Promise<{ code: string; expiresAt: string }> {
  const r = (await httpsCallable<unknown, Raw>(functions, "whatsappLinkStart", { timeout: 15_000 })({})).data;
  if (typeof r.code !== "string" || typeof r.expiresAtIso !== "string") throw new Error("Bad answer");
  return { code: r.code, expiresAt: r.expiresAtIso };
}

/** W4: the bot stops recognizing the linked number. */
export async function whatsappUnlink(): Promise<boolean> {
  const r = (await httpsCallable<unknown, Raw>(functions, "whatsappUnlink", { timeout: 15_000 })({})).data;
  return r.unlinked === true;
}

/* ---------- AI executive assistant (the app's matter functions, A6) ---------- */

/**
 * One of the app's matter functions. Every action goes through them, as in
 * the app: the server checks the tester list, the consent, every limit and
 * every send, and never does the same thing twice.
 */
export async function callMatter(name: string, data: unknown, timeoutMs: number): Promise<unknown> {
  return (await httpsCallable<unknown, unknown>(functions, name, { timeout: timeoutMs })(data)).data;
}

/** Any other of the app's server functions (for example the desktop notification addresses, S8). */
export async function callFunction(name: string, data: unknown, timeoutMs: number): Promise<unknown> {
  return (await httpsCallable<unknown, unknown>(functions, name, { timeout: timeoutMs })(data)).data;
}

type Docs = { id: string; data: Raw }[];

/** The owner's matters (read only: the server writes them), live. */
export function listenMatters(uid: string, on: (docs: Docs) => void, onError: (error: unknown) => void) {
  return onSnapshot(collection(db, `users/${uid}/matters`), (s) => on(s.docs.map((d) => ({ id: d.id, data: plainDoc(d.data()) }))), onError);
}

/** One matter, live (null once it is deleted). */
export function listenMatter(uid: string, matterId: string, on: (data: Raw | null) => void, onError: (error: unknown) => void) {
  return onSnapshot(doc(db, `users/${uid}/matters/${matterId}`), (s) => on(s.exists() ? plainDoc(s.data()) : null), onError);
}

/** The emails of one matter, the newest `max`, live. */
export function listenMessages(uid: string, matterId: string, max: number, on: (docs: Docs) => void, onError: (error: unknown) => void) {
  const q = query(collection(db, `users/${uid}/matters/${matterId}/messages`), orderBy("at", "desc"), limit(max));
  return onSnapshot(q, (s) => on(s.docs.map((d) => ({ id: d.id, data: plainDoc(d.data()) }))), onError);
}

/* ---------- Live records ---------- */

export type Handlers = {
  meetings: (docs: { id: string; data: Raw }[], fromCache: boolean) => void;
  tasks: (docs: { id: string; data: Raw }[], fromCache: boolean) => void;
  entitlement: (data: Raw | null) => void;
  /** `fromCache`: not confirmed by the server yet (a missing record may only be not loaded yet). */
  preferences: (data: Raw | null, fromCache: boolean) => void;
  error: (error: unknown) => void;
};

/** Listens to the user's records (the whole collections, as the app does). */
export function listen(uid: string, on: Handlers) {
  const stops = [
    onSnapshot(collection(db, `users/${uid}/meetings`), (s) => on.meetings(s.docs.map((d) => ({ id: d.id, data: plainDoc(d.data()) })), s.metadata.fromCache), on.error),
    onSnapshot(collection(db, `users/${uid}/tasks`), (s) => on.tasks(s.docs.map((d) => ({ id: d.id, data: plainDoc(d.data()) })), s.metadata.fromCache), on.error),
    onSnapshot(doc(db, `entitlements/${uid}`), (s) => on.entitlement(s.exists() ? plainDoc(s.data()) : null), on.error),
    onSnapshot(doc(db, `users/${uid}/settings/preferences`), (s) => on.preferences(s.exists() ? plainDoc(s.data()) : null, s.metadata.fromCache), on.error),
  ];
  return () => stops.forEach((stop) => stop());
}

export const newDocId = (uid: string, kind: "meetings" | "tasks" | "notes") => doc(collection(db, `users/${uid}/${kind}`)).id;

/** The owner's personal notes (the app's Notes screen), live. */
export function listenNotes(uid: string, on: (docs: Docs) => void, onError: (error: unknown) => void) {
  return onSnapshot(collection(db, `users/${uid}/notes`), (s) => on(s.docs.map((d) => ({ id: d.id, data: plainDoc(d.data()) }))), onError);
}

/** W5: the documents of one meeting (written only by the server's documents function), live. */
export function listenDocuments(uid: string, meetingId: string, on: (docs: Docs) => void, onError: (error: unknown) => void) {
  return onSnapshot(query(collection(db, `users/${uid}/documents`), where("meetingId", "==", meetingId)), (s) => on(s.docs.map((d) => ({ id: d.id, data: plainDoc(d.data()) }))), onError);
}

/** W5: the storage used by the owner's documents (usedBytes, limitBytes, count), live. */
export function listenDocumentUsage(uid: string, on: (data: Raw | null) => void, onError: (error: unknown) => void) {
  return onSnapshot(doc(db, `users/${uid}/documentUsage/current`), (d) => on(d.exists() ? plainDoc(d.data()) : null), onError);
}

/** A guest's answers to the owner's meetings (written by the guest page's server function), live. */
export function listenGuestResponses(uid: string, meetingId: string, on: (docs: Docs) => void, onError: (error: unknown) => void) {
  return onSnapshot(query(collection(db, `users/${uid}/guestResponses`), where("meetingId", "==", meetingId)), (s) => on(s.docs.map((d) => ({ id: d.id, data: plainDoc(d.data()) }))), onError);
}

/* ---------- Shared AI chat history (W3, the phone's users/{uid}/assistant/thread) ---------- */

const threadPath = (uid: string) => `users/${uid}/assistant/thread`;

/**
 * Reads the chat history document and writes what `decide` returns, in one
 * transaction (as the phone does), so a change made on the phone at the same
 * moment is never lost.
 */
export async function transactThread(uid: string, decide: (current: Raw | null) => Raw | null): Promise<{ current: Raw | null; written: Raw | null }> {
  const ref = doc(db, threadPath(uid));
  return runTransaction(
    db,
    async (tx) => {
      const s = await tx.get(ref);
      const current = s.exists() ? plainDoc(s.data()) : null;
      const written = decide(current);
      if (written) tx.set(ref, written);
      return { current, written };
    },
    { maxAttempts: 3 },
  );
}

/** The chat history document, live (null when there is none yet); `fromCache` = not confirmed by the server yet. */
export function listenThread(uid: string, on: (data: Raw | null, fromCache: boolean) => void, onError: (error: unknown) => void) {
  return onSnapshot(doc(db, threadPath(uid)), (s) => on(s.exists() ? plainDoc(s.data()) : null, s.metadata.fromCache), onError);
}

/** One server-owned record the owner may read (usage counters), once. */
export async function readDoc(path: string): Promise<Raw | null> {
  const s = await getDoc(doc(db, path));
  return s.exists() ? plainDoc(s.data()) : null;
}

/**
 * Changes only the given fields of a document, as the app saves a note: a
 * change to another field made at the same moment on another device stays.
 */
export async function updateFields(path: string, patch: Raw) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Save timed out")), SAVE_LIMIT_MS);
  });
  try {
    await Promise.race([updateDoc(doc(db, path), patch), limit]);
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Writes ---------- */

const SAVE_LIMIT_MS = 30_000;

export type Write = { path: string; mode: "create" | "set" | "delete"; data: Raw | null; updatedAt: string };

const isNewer = (current: Raw, updatedAt: string) => {
  const server = typeof current.updatedAt === "string" ? Date.parse(current.updatedAt) : NaN;
  return server > Date.parse(updatedAt);
};

/**
 * Saves several documents together, or none of them. As in the app, the newest
 * version wins: a document changed more recently on another device is left as
 * it is, and a document to create that already exists isn't overwritten.
 */
export async function commit(writes: Write[]) {
  const saved = runTransaction(
    db,
    async (tx) => {
      const refs = writes.map((w) => doc(db, w.path));
      const current = await Promise.all(refs.map((ref) => tx.get(ref)));
      writes.forEach((w, i) => {
        const snap = current[i];
        const exists = snap.exists();
        if (w.mode === "create") {
          if (!exists && w.data) tx.set(refs[i], w.data);
        } else if (exists && isNewer(plainDoc(snap.data()), w.updatedAt)) {
          // changed on another device in the meantime: the newer version stays
        } else if (w.mode === "delete") {
          if (exists) tx.delete(refs[i]);
        } else if (w.data) {
          tx.set(refs[i], w.data);
        }
      });
    },
    { maxAttempts: 3 },
  );
  // a save that hangs (a lost connection) reports an error instead of spinning for ever
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Save timed out")), SAVE_LIMIT_MS);
  });
  try {
    await Promise.race([saved, limit]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Saves changed settings as the app does: only those fields, with a new time.
 * It only updates the record the app created, never creates one: the record
 * is how the website knows the app was used (see isAppPreferences).
 */
export async function savePreferences(uid: string, patch: Raw, updatedAt: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Save timed out")), SAVE_LIMIT_MS);
  });
  try {
    await Promise.race([updateDoc(doc(db, `users/${uid}/settings/preferences`), { ...patch, updatedAt }), limit]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * A new account's records, as the app writes them on its first start: the
 * profile and the whole settings record with the app's defaults (language and
 * time zone of this browser, onboarding not done yet). Fields an older website
 * version saved in a partial settings record stay.
 */
export async function createAccountRecords(user: User, ctx: { language: "en" | "es"; timezone: string; now: string }) {
  const profileRef = doc(db, `users/${user.uid}`);
  const prefsRef = doc(db, `users/${user.uid}/settings/preferences`);
  const current = auth.currentUser;
  await runTransaction(db, async (tx) => {
    const [profile, prefs] = await Promise.all([tx.get(profileRef), tx.get(prefsRef)]);
    if (!profile.exists()) {
      tx.set(profileRef, {
        uid: user.uid,
        email: current?.email?.slice(0, 254) ?? null,
        displayName: current?.displayName?.slice(0, 200) ?? null,
        photoURL: current?.photoURL?.slice(0, 2048) ?? null,
        createdAt: ctx.now,
        updatedAt: ctx.now,
        lastLoginAt: ctx.now,
      });
    }
    const existing = prefs.exists() ? plainDoc(prefs.data()) : {};
    tx.set(prefsRef, { ...newAccountPreferences(ctx.language, ctx.timezone), ...existing, updatedAt: ctx.now });
  });
}

/** The app's createDefaultPreferences (src/core/types.ts), for this browser. */
function newAccountPreferences(language: "en" | "es", timezone: string): Raw {
  return {
    language,
    timezone,
    alertEnabled: true,
    alertIntensity: "max",
    importedAlertIntensity: null,
    alertSoundType: "voice_and_sound",
    alertVolume: 0.8,
    vibrationEnabled: true,
    defaultAlertTimes: [15, 5, 0],
    snoozeMinutes: 5,
    followUpEnabled: true,
    briefingEnabled: false,
    briefingTime: "08:00",
    statusNotificationEnabled: false,
    briefingFullScreen: false,
    defaultTravelMinutes: 0,
    use24HourClock: null,
    onboardingCompleted: false,
    googleCalendarSyncEnabled: false,
    deviceCalendarImportIds: [],
    deviceCalendarExportId: null,
    todoListId: null,
    todoListName: null,
    gtasksListId: null,
    gtasksListName: null,
  };
}

/** Keeps the profile's identity up to date, as the app does on each sign-in. */
export async function ensureProfile(user: User, now: string) {
  const ref = doc(db, `users/${user.uid}`);
  const allowed = ["uid", "email", "displayName", "photoURL", "createdAt", "updatedAt", "lastLoginAt", "legacyMigratedAt"];
  const current = auth.currentUser;
  const identity = { uid: user.uid, email: current?.email?.slice(0, 254) ?? null, displayName: current?.displayName?.slice(0, 200) ?? null, photoURL: current?.photoURL?.slice(0, 2048) ?? null, updatedAt: now, lastLoginAt: now };
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = plainDoc(snap.data());
    // an old profile is converted by the app, which knows the old format
    if (Object.keys(data).some((k) => !allowed.includes(k))) return;
    tx.set(ref, typeof data.createdAt === "string" ? identity : { ...identity, createdAt: now }, { merge: true });
  });
}
