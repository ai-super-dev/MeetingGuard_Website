import type { Metadata } from "next";
import { MANIFEST_PATH } from "@/lib/agenda/desktop";
import { agendaEn, agendaEs } from "@/lib/agenda/i18n";
import type { Lang } from "@/lib/routes";
import { siteConfig } from "@/lib/site";

export type AgendaPageKey = "dashboard" | "agenda" | "calendar" | "tasks" | "notes" | "insights" | "summaries" | "today" | "account" | "signIn" | "invite" | "assistant" | "chat";

/** Defaults for every agenda page: private, so never indexed. */
export function agendaBaseMetadata(lang: Lang): Metadata {
  const a = lang === "es" ? agendaEs : agendaEn;
  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: a.meta.dashboard, template: "%s | Meeting Guard AI" },
    description: a.meta.description,
    applicationName: siteConfig.name,
    robots: { index: false, follow: false },
    // the desktop app (installed from Chrome or Edge, or added to the Dock from Safari)
    manifest: MANIFEST_PATH[lang],
  };
}

export function agendaMetadata(lang: Lang, page: AgendaPageKey): Metadata {
  const a = lang === "es" ? agendaEs : agendaEn;
  return { title: a.meta[page] };
}
