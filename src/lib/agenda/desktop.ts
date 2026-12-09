import { agendaEn, agendaEs } from "@/lib/agenda/i18n";
import { LIVE, MATTERS_ENABLED } from "@/lib/agenda/config";
import type { Lang } from "@/lib/routes";
import { siteConfig } from "@/lib/site";

/*
 * The desktop app: the web agenda installed from Chrome or Edge (or added to
 * the Dock from Safari on a Mac). It is the same website, in its own window
 * with its own icon, so it updates with every deploy of the site.
 *
 * One manifest per language: the app opens in the language it was installed
 * in. The scope is the whole site, so the language switch and the link back
 * to the website stay inside the app window.
 */

export const MANIFEST_PATH: Record<Lang, string> = {
  en: "/manifest-en.webmanifest",
  es: "/manifest-es.webmanifest",
};

/** The page colour of the agenda (dark), also the window's title bar while it loads. */
const BACKGROUND = "#07070a";

export function desktopManifest(lang: Lang) {
  const a = lang === "es" ? agendaEs : agendaEn;
  const base = lang === "es" ? "/es/app" : "/app";
  const shortcut = (name: string, path: string) => ({
    name,
    url: `${base}${path}`,
    icons: [{ src: "/icons/desktop-192.png", sizes: "192x192", type: "image/png" }],
  });
  return {
    // the id keeps the English and the Spanish app apart, also if a start address changes later
    id: `${base}/`,
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: a.meta.description,
    lang,
    dir: "ltr",
    start_url: `${base}/`,
    scope: "/",
    display: "standalone",
    background_color: BACKGROUND,
    theme_color: BACKGROUND,
    icons: [
      { src: "/icons/desktop-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/desktop-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/desktop-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // right-click on the app's icon (Windows taskbar, Mac Dock); the dashboard opens the form for ?new=meeting
    shortcuts: [
      shortcut(a.toolbar.newMeeting, "/?new=meeting"),
      shortcut(a.nav.agenda, "/meetings/"),
      shortcut(a.nav.calendar, "/calendar/"),
      shortcut(a.nav.tasks, "/tasks/"),
      ...(MATTERS_ENABLED && LIVE ? [shortcut(a.nav.assistant, "/assistant/")] : []),
    ],
  };
}

/** The manifest as the file the browser downloads. */
export function manifestResponse(lang: Lang) {
  return new Response(JSON.stringify(desktopManifest(lang), null, 2), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
