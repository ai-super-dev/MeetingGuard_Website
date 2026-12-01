"use client";

import { useAs } from "@/lib/agenda/assistantI18n";
import type { Lang, MatterUsageMeter, Used } from "@/lib/agenda/matters";
import { Note } from "./shared";

/** "Dec 1" / "1 dic": the day the allowance starts again (the first of the next month, UTC). */
function resetDay(iso: string, lang: Lang) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(date);
  } catch {
    return null;
  }
}

function Bar({ label, value, compact }: { label: string; value: Used; compact?: boolean }) {
  const t = useAs();
  const share = value.limit > 0 ? Math.min(1, value.used / value.limit) : 0;
  const full = value.limit > 0 && value.used >= value.limit;
  const near = !full && share >= 0.8;
  const tone = full ? "bg-accent" : near ? "bg-warm" : "bg-[#4f8df9]";
  return (
    <div className="min-w-0">
      {compact ? (
        // the short version sits three in a row: the label, then the number under it
        <>
          <span title={label} className="block truncate text-[0.74rem] text-white/50">
            {label}
          </span>
          <span className={`block text-[0.84rem] font-semibold whitespace-nowrap tabular-nums sm:text-[0.9rem] ${full ? "text-accent-soft" : "text-white/85"}`}>
            {t.usage.of(value.used, value.limit)}
          </span>
        </>
      ) : (
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[0.86rem] text-white/75">{label}</span>
          <span className={`shrink-0 text-[0.84rem] tabular-nums ${full ? "font-semibold text-accent-soft" : "text-white/70"}`}>
            {full ? `${t.usage.full} (${t.usage.of(value.used, value.limit)})` : t.usage.of(value.used, value.limit)}
          </span>
        </div>
      )}
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={value.limit}
        aria-valuenow={Math.min(value.used, value.limit)}
        aria-valuetext={t.usage.of(value.used, value.limit)}
        className={`mt-1.5 overflow-hidden rounded-full bg-white/[0.08] ${compact ? "h-1" : "h-1.5"}`}
      >
        <div className={`h-full rounded-full transition-[width] ${tone}`} style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
    </div>
  );
}

/**
 * The usage meter (matterUsage), as in the app's settings: this month's
 * matters, emails and voice minutes, and a note when today's limit is reached.
 * `compact` is the short version on the assistant's home.
 */
export function UsageMeter({ usage, lang, compact = false }: { usage: MatterUsageMeter; lang: Lang; compact?: boolean }) {
  const t = useAs();
  const voice = usage.voiceMinutes.limit > 0;
  const resets = resetDay(usage.resetsAt, lang);
  return (
    <div className="space-y-3">
      {usage.today.capReached && <Note tone="warning">{t.usage.capReached}</Note>}
      <div className={`grid gap-y-3 ${compact ? `gap-x-3 sm:gap-x-5 ${voice ? "grid-cols-3" : "grid-cols-2"}` : "gap-x-5"}`}>
        <Bar label={t.usage.matters} value={usage.matters} compact={compact} />
        <Bar label={t.usage.emails} value={usage.emails} compact={compact} />
        {voice && <Bar label={t.usage.voice} value={usage.voiceMinutes} compact={compact} />}
      </div>
      {!compact && resets && <p className="text-[0.78rem] text-white/45">{t.usage.resets(resets)}</p>}
    </div>
  );
}
