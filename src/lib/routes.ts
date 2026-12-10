/*
 * URL scheme: English at the root, Spanish under /es/ with the same slugs,
 * except the pages in ES_SLUGS. Every page exists in both languages.
 */

export type Lang = "en" | "es";
export const LANGS: readonly Lang[] = ["en", "es"];

/**
 * Pages whose Spanish address has its own slug (M18: the payment page links to
 * these addresses, so they must not change). Language-neutral path -> Spanish path.
 */
export const ES_SLUGS: Readonly<Record<string, string>> = {
  "/pricing": "/precios",
  "/refund-policy": "/politica-de-reembolso",
};
const FROM_ES_SLUG: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(ES_SLUGS).map(([path, es]) => [es, path]));

/**
 * The page's URL, ending in a slash: `/privacy-policy` -> `/privacy-policy/`, or
 * `/es/privacy-policy/` for Spanish; `/` -> `/es/`; `/pricing` -> `/es/precios/`.
 * A query or hash stays after the slash. Every page is built as a folder with an
 * index.html (trailingSlash in next.config.ts), which any web server serves
 * without special rules.
 */
export function localize(path: string, lang: Lang) {
  const [, base, rest] = path.match(/^([^?#]*)(.*)$/)!;
  const page = base.endsWith("/") ? base : `${base}/`;
  if (lang === "en") return page + rest;
  if (page === "/") return "/es/" + rest;
  const own = ES_SLUGS[page.slice(0, -1)];
  return `/es${own ? `${own}/` : page}` + rest;
}

/** Splits a pathname into its language and the language-neutral path (no final slash). */
export function splitPath(pathname: string): { lang: Lang; path: string } {
  const p = (pathname || "/").replace(/(.)\/+$/, "$1");
  if (p === "/es") return { lang: "es", path: "/" };
  if (p.startsWith("/es/")) {
    const es = p.slice(3);
    return { lang: "es", path: FROM_ES_SLUG[es] ?? es };
  }
  return { lang: "en", path: p };
}

/** The features shown as tiles on the home page. */
export const FEATURE_SLUGS = ["voice-assistant", "alarms", "tasks", "agenda", "whatsapp", "meeting-links", "integrations", "debrief", "notes", "directions", "stop-reminders"] as const;
export type FeatureSlug = (typeof FEATURE_SLUGS)[number];

/** Every page, language-neutral. */
export const PAGES = ["/", "/pricing", "/privacy-policy", "/terms-of-service", "/refund-policy", "/delete-account", "/desktop-app"] as const;
