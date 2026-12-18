/*
 * Usage statistics on the website, the same rule as the app (M17, reportActivity on our own
 * server): dates, labels and counts only, never meetings, Requests or emails. In the EU, the EEA,
 * the UK and Switzerland (or when the region is unknown) nothing is sent until the visitor turns
 * it on in Profile; elsewhere it is on until turned off. The choice is kept in this browser.
 * The region comes from the browser's language setting (no IP lookup, no location).
 */

const INSTALL_KEY = "mg-install-id";
const CHOICE_KEY = "mg-usage-stats";
const OPEN_KEY = "mg-stats-open";
const dayKey = (uid: string) => `mg-stats-day:${uid}`;

/** The app's GROWTH_CONSENT_REGIONS. */
const CONSENT_REGIONS = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "IS", "LI", "NO", "GB", "CH",
  "GF", "GP", "MQ", "RE", "YT", "MF", "AX", "GI", "IM", "JE", "GG",
]);

/** The two-letter region of the browser's language ("es-MX" is MX), or null. */
export function browserCountry(): string | null {
  if (typeof navigator === "undefined") return null;
  for (const tag of [navigator.language, ...(navigator.languages ?? [])]) {
    const region = /^[a-z]{2,3}(?:-[A-Za-z]{4})?-([A-Za-z]{2})\b/.exec(tag ?? "")?.[1];
    if (region) return region.toUpperCase();
  }
  return null;
}

export const needsConsent = (country: string | null) => country === null || CONSENT_REGIONS.has(country);

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

/** A random id for this browser (local storage only; not a device identifier). */
export function installId(): string | null {
  const current = read(INSTALL_KEY);
  if (current && /^[A-Za-z0-9_-]{16,64}$/.test(current)) return current;
  const c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const id = Array.from(crypto.getRandomValues(new Uint8Array(22)), (b) => c[b % 64]).join("");
  write(INSTALL_KEY, id);
  return read(INSTALL_KEY) === id ? id : null;
}

/** Whether statistics are on in this browser, and whether turning them on is the visitor's consent. */
export function statsChoice(): { on: boolean; consent: boolean } {
  const consent = needsConsent(browserCountry());
  const stored = read(CHOICE_KEY);
  return { on: stored === "on" ? true : stored === "off" ? false : !consent, consent };
}

export function setStatsChoice(on: boolean) {
  write(CHOICE_KEY, on ? "on" : "off");
}

type Call = (data: unknown) => Promise<unknown>;

/**
 * The reports of a signed-in visit: this browser's first open (once) and the account's day (once
 * a UTC day). Nothing while statistics are off.
 */
export async function reportVisit(call: Call, uid: string, info: { language: "en" | "es"; onboardingCompleted: boolean; hasMeetings: boolean }) {
  const choice = statsChoice();
  if (!choice.on) return;
  const id = installId();
  const country = browserCountry();
  const context = { platform: "web", language: info.language, country };
  if (id && read(OPEN_KEY) !== "1") {
    await call({ kind: "open", installId: id, ...context });
    write(OPEN_KEY, "1");
  }
  const today = new Date().toISOString().slice(0, 10);
  if (read(dayKey(uid)) === today) return;
  await call({ kind: "day", installId: id, onboardingCompleted: info.onboardingCompleted, hasMeetings: info.hasMeetings, consent: choice.consent ? "granted" : "not_required", ...context });
  write(dayKey(uid), today);
}

/** Turned off: the server deletes this account's records. */
export async function reportOff(call: Call) {
  await call({ kind: "off", installId: installId() });
}
