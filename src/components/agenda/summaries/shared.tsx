"use client";

/*
 * Pieces shared by the meeting summaries pages (W2): dates in the account's
 * zone, copying, confirmations, the help sheet, and the page's own addresses
 * (?s=<id> opens a summary, &review=1 its suggested tasks, ?setup=1 the setup).
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { CircleAlert, Info, ShieldCheck } from "lucide-react";
import { useA } from "@/lib/agenda/i18n";
import { displayZone, useAgenda } from "@/lib/agenda/store";
import { parseFathomReturn, PROVIDER_DAYS, type SummaryError, type Tier } from "@/lib/agenda/summaries";
import { errorKey, type Labels } from "@/lib/agenda/summariesModel";
import { useSt } from "@/lib/agenda/summariesI18n";
import { fmtDay, fmtTime, LOCALE } from "@/lib/agenda/time";
import { useLang } from "@/lib/language";
import { Button, Dialog } from "../ui";

/* ---------- Dates ---------- */

export function useSummaryFormat() {
  const lang = useLang();
  const s = useAgenda();
  const zone = displayZone(s);
  return useMemo(() => {
    const when = (iso: string | null | undefined) => {
      const d = iso ? new Date(iso) : null;
      if (!d || !Number.isFinite(d.getTime())) return "";
      const thisYear = d.getFullYear() === new Date().getFullYear();
      return new Intl.DateTimeFormat(LOCALE[lang], { timeZone: zone, month: "short", day: "numeric", year: thisYear ? undefined : "numeric", hour: "numeric", minute: "2-digit" }).format(d);
    };
    const date = (iso: string | Date) => new Intl.DateTimeFormat(LOCALE[lang], { timeZone: zone, day: "numeric", month: "long", year: "numeric" }).format(typeof iso === "string" ? new Date(iso) : iso);
    const day = (key: string) => fmtDay(key, lang, { weekday: "short", month: "short", day: "numeric" });
    const longDay = (key: string) => fmtDay(key, lang);
    const time = (hhmm: string) => {
      const [h, m] = hhmm.split(":").map(Number);
      return fmtTime(new Date(Date.UTC(2026, 0, 1, h, m)), lang, "UTC");
    };
    const labels: Labels = { date: day, time };
    return { lang, zone, when, date, day, longDay, time, labels };
  }, [lang, zone]);
}

/* ---------- Copying ---------- */

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Shares through the browser's sheet where there is one, else copies (the phone's Share). */
export async function shareText(text: string): Promise<"shared" | "copied" | "failed"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return "shared";
    }
  }
  return (await copyText(text)) ? "copied" : "failed";
}

/* ---------- Layout ---------- */

export function Card({ children, className = "", ...rest }: { children: ReactNode; className?: string } & Record<`data-${string}`, string | boolean | undefined>) {
  return (
    <section {...rest} className={`surface rounded-2xl p-4 sm:p-5 ${className}`}>
      {children}
    </section>
  );
}

export function CardTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-3">
      <h2 className="min-w-0 flex-1 text-[1rem] font-semibold">{children}</h2>
      {extra}
    </div>
  );
}

export function Muted({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-[0.84rem] leading-relaxed text-white/60 ${className}`}>{children}</p>;
}

/** A coloured note: info (neutral), warn (needs a look) or error. */
export function Banner({ tone = "info", children, className = "" }: { tone?: "info" | "warn" | "error"; children: ReactNode; className?: string }) {
  const look = tone === "error" ? "border-accent/40 bg-accent/[0.08]" : tone === "warn" ? "border-warm/35 bg-warm/[0.07]" : "border-white/10 bg-white/[0.03]";
  const Icon = tone === "info" ? Info : CircleAlert;
  return (
    <div role={tone === "error" ? "alert" : undefined} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[0.84rem] leading-relaxed text-white/80 ${look} ${className}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone === "info" ? "text-white/50" : tone === "warn" ? "text-warm" : "text-accent-soft"}`} aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function TierChip({ tier }: { tier: Tier | null }) {
  const t = useSt();
  if (!tier) return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.72rem] font-medium ${tier === "vendor_verified" ? "bg-[#1fa37a]/15 text-[color:color-mix(in_srgb,#1fa37a_65%,var(--color-white))]" : "bg-white/[0.07] text-white/65"}`}>
      {tier === "vendor_verified" && <ShieldCheck className="h-3 w-3" aria-hidden />}
      {t(`common.chip.${tier}`)}
    </span>
  );
}

export function ErrorBlock({ error, onRetry, textKey }: { error: SummaryError | null; onRetry?: () => void; textKey?: string }) {
  const t = useSt();
  return (
    <Card className="text-center" data-summaries-error>
      <p className="text-[0.92rem] text-white/80">{t(textKey ?? errorKey(error))}</p>
      {onRetry && (
        <Button className="mt-4" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      )}
    </Card>
  );
}

/** "Are you sure?" with one action. */
export function Confirm({ title, body, confirm, cancel, danger = false, onConfirm, onClose, onCancel, children }: { title: string; body?: ReactNode; confirm: string; cancel?: string; danger?: boolean; onConfirm: () => Promise<void> | void; onClose: () => void; onCancel?: () => void; children?: ReactNode }) {
  const t = useSt();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      title={title}
      size="sm"
      onClose={() => !busy && onClose()}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel ?? onClose} disabled={busy}>
            {cancel ?? t("common.cancel")}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            busy={busy}
            data-autofocus
            data-confirm
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirm}
          </Button>
        </>
      }
    >
      {body && <div className="text-[0.88rem] leading-relaxed text-white/75">{body}</div>}
      {children}
    </Dialog>
  );
}

/* ---------- Help ---------- */

export function HelpDialog({ onClose }: { onClose: () => void }) {
  const t = useSt();
  const p = { providerDays: PROVIDER_DAYS };
  const block = (title: string, lines: string[]) => (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-1.5 text-[0.9rem] font-semibold">{title}</h3>
      <ul className="list-disc space-y-1.5 pl-5 text-[0.84rem] leading-relaxed text-white/70">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </section>
  );
  return (
    <Dialog title={t("help.title")} size="lg" onClose={onClose} footer={<Button onClick={onClose}>{t("help.close")}</Button>}>
      <div data-summaries-help>
        <p className="text-[0.9rem] font-medium">{t("common.productLine")}</p>
        <Muted className="mt-1">{t("common.productLineMore")}</Muted>
        {block(t("fathom.title"), [t("fathom.body"), t("fathom.note")])}
        {block(t("connect.email.title"), [t("connect.email.body"), t("connect.intro")])}
        {block(t("connect.checks.title"), ["signature", "sender", "mailbox", "fresh", "match", "refused"].map((k) => t(`connect.checks.${k}`)))}
        {block(t("common.privacy.title"), [t("common.privacy.encrypted", p), t("common.privacy.yoursOnly"), t("common.privacy.deletable", p), t("common.privacy.refused"), t("common.otherRecorder")])}
        {block(t("connect.retention.title"), ["filed", "inbox", "refused", "suggestions", "tasks", "deleting", "openai", "copies"].map((k) => t(`connect.retention.${k}`, p)))}
      </div>
    </Dialog>
  );
}

/* ---------- The page's addresses ---------- */

export type SummaryRoute = { kind: "list"; tab: "inbox" | "setup" } | { kind: "summary"; id: string; review: boolean };

const ID = /^[A-Za-z0-9_-]{1,128}$/;

/** The sub-page from the address; the way back from Fathom (#fathom=...) opens the setup, where it is finished. */
export function routeFromSearch(search: string, hash = ""): SummaryRoute {
  const q = new URLSearchParams(search);
  const id = q.get("s");
  if (id && ID.test(id)) return { kind: "summary", id, review: q.get("review") === "1" };
  return { kind: "list", tab: q.get("setup") === "1" || parseFathomReturn(hash) ? "setup" : "inbox" };
}

export function searchOf(route: SummaryRoute) {
  if (route.kind === "summary") return `?s=${encodeURIComponent(route.id)}${route.review ? "&review=1" : ""}`;
  return route.tab === "setup" ? "?setup=1" : "";
}

/** The sub-page from the address; go() changes it with the browser's history (Back works). */
export function useSummaryRoute() {
  const [route, setRoute] = useState<SummaryRoute>(() => (typeof window === "undefined" ? { kind: "list", tab: "inbox" } : routeFromSearch(window.location.search, window.location.hash)));
  useEffect(() => {
    const back = () => setRoute(routeFromSearch(window.location.search, window.location.hash));
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const go = useCallback((next: SummaryRoute, opts: { replace?: boolean } = {}) => {
    const url = `${window.location.pathname}${searchOf(next)}`;
    if (opts.replace) window.history.replaceState(window.history.state, "", url);
    else window.history.pushState(window.history.state, "", url);
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);
  return { route, go };
}

/** The agenda's words for reminders ("No reminder", "At due time", "15 min before"). */
export function useReminderLabel() {
  const a = useA();
  return (min: number | null) => (min === null ? a.taskEditor.reminderNone : min === 0 ? a.taskEditor.atDueTime : a.reminder(min));
}
