/*
 * The Firebase web app's public settings, set when the site is built (see
 * .env.example). They identify the project; access is enforced by sign-in and
 * the server rules. Without them, /app runs as a preview with sample data kept
 * in this browser.
 */

export const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

/** True when this build is connected to the app's records. */
export const LIVE = !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.authDomain && FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.appId);

export const FUNCTIONS_REGION = process.env.NEXT_PUBLIC_FUNCTIONS_REGION || "us-central1";

/** Sign in with Apple needs a Services ID in Firebase before it works on the web, so it is switched on separately. */
export const APPLE_SIGN_IN = process.env.NEXT_PUBLIC_APPLE_SIGN_IN === "1";

/**
 * Continue with Microsoft: the app's Azure app registration (public values, the
 * app's EXPO_PUBLIC_MSAL_CLIENT_ID and _TENANT). Empty hides the button.
 */
export const MSAL_CLIENT_ID = process.env.NEXT_PUBLIC_MSAL_CLIENT_ID ?? "";
export const MSAL_TENANT = process.env.NEXT_PUBLIC_MSAL_TENANT || "common";

/**
 * The AI executive assistant's page (A6): "1" shows it. Off by default, so it
 * stays hidden on the live site until the beta. The server still decides who
 * may use it.
 */
export const MATTERS_ENABLED = process.env.NEXT_PUBLIC_MATTERS_ENABLED === "1";

/**
 * The AI chat's shared history with the phone (W3, users/{uid}/assistant/thread).
 * On unless "0": then the chat stays in this browser only.
 */
export const AI_THREAD_SYNC = process.env.NEXT_PUBLIC_AI_THREAD_SYNC !== "0";

/**
 * Connect Fathom from the website (W2): the Connect button. The server sends
 * the sign-in back to the summaries page of the site it started from
 * (meetingguard.ai or staging.meetingguard.ai, #fathom=...). "0" hides it again:
 * the website then says to connect Fathom in the app (status, sync and
 * Disconnect still work).
 */
export const FATHOM_WEB_CONNECT = process.env.NEXT_PUBLIC_FATHOM_WEB_CONNECT !== "0";

/**
 * App Check (A7, switched on by the server in A9): the reCAPTCHA Enterprise site
 * key of the web app, from Firebase console > App Check > Apps. With it, every
 * call to the app's functions and every Firestore read carries an App Check
 * token. Empty (the default): App Check is off and nothing changes.
 */
export const APPCHECK_SITE_KEY = process.env.NEXT_PUBLIC_APPCHECK_SITE_KEY ?? "";

/**
 * Desktop notifications with the app window closed (S8): the server's public
 * web push key (VAPID, base64url). Empty (the default): this browser is never
 * registered for pushes; the open window still shows its own notifications.
 */
export const WEB_PUSH_KEY = process.env.NEXT_PUBLIC_WEB_PUSH_KEY ?? "";

/** For testing against the local Firebase emulators. */
export const EMULATOR_HOST = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST ?? "";
