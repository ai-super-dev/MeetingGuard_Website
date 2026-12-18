"use client";

/*
 * Insights: the app's Insights screen (src/screens/insights/AIInsightsScreen.tsx). Week or month
 * numbers computed in the browser from the meetings (src/lib/agenda/insights.ts): meetings, time,
 * average length, busiest day, load by day, where the meetings come from, overlapping and
 * back-to-back meetings, and coming meetings worth a look. Optional AI suggestions through the
 * app's assistant, explained first (one AI action); proposed changes are confirmed in the app.
 */

import { useMemo, useState, type ReactNode } from "react";
import { AlertCircle, BarChart3, CalendarDays, ChevronRight, Hourglass, Info, Lightbulb, Loader2, Sparkles } from "lucide-react";
import { AgendaFrame } from "@/components/agenda/Frame";
import { suggestedTime, useMeetingFlows } from "@/components/agenda/MeetingFlows";
import { SOURCE_COLOR } from "@/components/agenda/look";
import { Button, Dialog, Segmented } from "@/components/agenda/ui";
import { Heading } from "@/views/agenda/DashboardPage";
import { useF } from "@/lib/agenda/featuresI18n";
import { useNow, useOnline } from "@/lib/agenda/hooks";
import { useA } from "@/lib/agenda/i18n";
import { loadFraction, periodInsights, type InsightPeriod, type Pair } from "@/lib/agenda/insights";
import { expandAll } from "@/lib/agenda/recurrence";
import { askAssistant, AssistantError, calendarOf, displayZone, useAgenda } from "@/lib/agenda/store";
import { addDays, dayKey, dayStart, fmtDay, fmtDayRange, fmtDuration, fmtRange, weekdayNames } from "@/lib/agenda/time";
import type { MeetingSource, Occurrence } from "@/lib/agenda/types";
import { useLang } from "@/lib/language";

export function InsightsPage() {
  const f = useF();
  return (
    <AgendaFrame title={f.insights.title}>
      <Insights />
    </AgendaFrame>
  );
}

/** The app's colours for where a meeting comes from: the calendar's, violet for the assistant. */
const SOURCE_DOT: Record<MeetingSource, string> = {
  manual: SOURCE_COLOR.meetingguard,
  ai_chat: "#b07cf0",
  whatsapp: "#25d366",
  google: SOURCE_COLOR.google,
  device: SOURCE_COLOR.device,
  outlook: SOURCE_COLOR.outlook,
};

function Insights() {
  const a = useA();
  const f = useF();
  const t = f.insights;
  const s = useAgenda();
  const lang = useLang();
  const now = useNow();
  const zone = displayZone(s);
  const today = dayKey(new Date(now), zone);
  const flows = useMeetingFlows();
  const [period, setPeriod] = useState<InsightPeriod>("week");

  const occs = useMemo(() => expandAll(s.meetings, dayStart(addDays(today, -40), zone), dayStart(addDays(today, 40), zone)), [s.meetings, today, zone]);
  const data = useMemo(() => periodInsights(occs, period, today, zone, now, lang), [occs, period, today, zone, now, lang]);
  const open = (o: Occurrence) => flows.details({ id: o.meeting.id, key: o.key });
  const range = fmtDayRange(data.days[0], data.days[data.days.length - 1], lang);

  return (
    <div className="mx-auto w-full max-w-[max(1180px,84%)] space-y-5" data-insights>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.85rem] text-white/60">{t.subtitle}</p>
          <p className="mt-1 text-[0.82rem] font-medium text-white/75 first-letter:uppercase" data-insights-range>
            {range}
          </p>
        </div>
        <Segmented<InsightPeriod>
          label={t.period}
          value={period}
          onChange={setPeriod}
          options={[
            { value: "week", label: t.week },
            { value: "month", label: t.month },
          ]}
        />
      </div>

      {data.count === 0 ? (
        <section className="surface flex flex-col items-center rounded-2xl px-5 py-10 text-center" data-insights-empty>
          <span aria-hidden className="grid h-11 w-11 place-items-center rounded-xl bg-white/[0.06] text-white/60">
            <BarChart3 className="h-5 w-5" />
          </span>
          <p className="mt-3 text-[0.98rem] font-semibold">{t.empty}</p>
          <p className="mt-1 max-w-[420px] text-[0.85rem] text-white/55">{t.emptyHint}</p>
          <Button variant="meeting" className="mt-4" onClick={() => flows.newMeeting(today, suggestedTime(today, today, now, zone))}>
            {a.dashboard.newMeeting}
          </Button>
        </section>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-insights-stats>
            <Stat label={t.statMeetings} value={String(data.count)} note={data.allDayCount ? t.allDay(data.allDayCount) : undefined} />
            <Stat label={t.statTime} value={fmtDuration(data.totalMinutes)} />
            <Stat label={t.statAverage} value={data.averageMinutes === null ? t.averageNone : fmtDuration(data.averageMinutes)} small={data.averageMinutes === null} />
            <Stat
              label={t.busiest}
              value={data.busiest ? fmtDay(data.busiest.day, lang, { weekday: "short", month: "short", day: "numeric" }) : "-"}
              note={data.busiest ? `${t.meetingsCount(data.busiest.count)} · ${fmtDuration(data.busiest.minutes)}` : undefined}
              small
            />
          </dl>

          <div className="grid gap-5 lg:grid-cols-2">
            <section aria-labelledby="ins-load" className="surface self-start overflow-hidden rounded-2xl" data-insights-load>
              <Heading id="ins-load" icon={<BarChart3 />} title={t.loadTitle} />
              <div className="px-4 py-4 sm:px-5">
                {period === "month" && <p className="mb-3 text-[0.78rem] text-white/50">{t.monthHint}</p>}
                <ul className="space-y-2">
                  {data.load.map((d) => {
                    const name = d.day ? fmtDay(d.day, lang, { weekday: "short", day: "numeric" }) : weekdayNames(lang)[(d.weekday + 6) % 7];
                    const label = `${t.meetingsCount(d.count)} · ${fmtDuration(d.minutes)}`;
                    return (
                      <li key={d.key} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 text-[0.8rem]">
                        <span className="text-white/65 first-letter:uppercase">{name}</span>
                        <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                          <span className="block h-full rounded-full bg-white/70" style={{ width: d.count ? `${Math.max(4, Math.round(loadFraction(d, data.load) * 100))}%` : 0 }} />
                        </span>
                        <span className="text-right text-white/55 tabular-nums">{d.count ? label : "-"}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>

            <section aria-labelledby="ins-sources" className="surface self-start overflow-hidden rounded-2xl" data-insights-sources>
              <Heading id="ins-sources" icon={<CalendarDays />} title={t.sourcesTitle} />
              <ul className="divide-y divide-white/[0.06]">
                {data.sources.map((x) => (
                  <li key={x.source} className="flex items-center gap-3 px-4 py-2.5 text-[0.88rem] sm:px-5">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SOURCE_DOT[x.source] }} />
                    <span className="min-w-0 flex-1">{t.sources[x.source]}</span>
                    <span className="text-white/60 tabular-nums">{x.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <PairCard id="ins-overlaps" icon={<AlertCircle />} tone="text-accent-soft" title={t.conflictsTitle} empty={t.conflictsNone} pairs={data.overlaps} zone={zone} onOpen={open} text={(p) => t.pair(p.first.title, p.second.title)} />
            <PairCard
              id="ins-back"
              icon={<Hourglass />}
              tone="text-warm"
              title={t.backTitle}
              hint={t.backHint}
              empty={t.backNone}
              pairs={data.backToBack}
              zone={zone}
              onOpen={open}
              text={(p) => t.backItem(p.second.title, p.first.title)}
            />
          </div>

          <section aria-labelledby="ins-attention" className="surface overflow-hidden rounded-2xl" data-insights-attention>
            <Heading id="ins-attention" icon={<Info />} title={t.attentionTitle} />
            <div className="space-y-4 px-4 py-4 sm:px-5">
              {data.missingPlace.length === 0 && <p className="text-[0.85rem] text-white/60">{t.attentionNone}</p>}
              {data.missingPlace.length > 0 && <MeetingList title={t.missingPlace(data.missingPlace.length)} icon={<Info />} items={data.missingPlace} zone={zone} onOpen={open} />}
              {data.withTips.length > 0 && <MeetingList title={t.withTips(data.withTips.length)} icon={<Lightbulb />} items={data.withTips} zone={zone} onOpen={open} />}
            </div>
          </section>
        </>
      )}

      <AiSuggestions period={period} />
      {flows.dialogs}
    </div>
  );
}

function Stat({ label, value, note, small = false }: { label: string; value: string; note?: string; small?: boolean }) {
  return (
    <div className="surface min-w-0 rounded-2xl px-4 py-3.5">
      <dt className="text-[0.76rem] text-white/55">{label}</dt>
      <dd className={`mt-1 font-semibold tabular-nums first-letter:uppercase ${small ? "text-[1.02rem]" : "text-[1.6rem] leading-tight"}`}>{value}</dd>
      {note && <dd className="mt-1 text-[0.74rem] text-white/50">{note}</dd>}
    </div>
  );
}

function Row({ o, zone, onOpen, children }: { o: Occurrence; zone: string; onOpen: (o: Occurrence) => void; children: ReactNode }) {
  const f = useF();
  const lang = useLang();
  const when = `${fmtDay(dayKey(o.start, zone), lang, { weekday: "short", month: "short", day: "numeric" })} · ${o.meeting.allDay ? f.today.allDay : fmtRange(o.start, o.end, lang, zone)}`;
  return (
    <li>
      <button type="button" onClick={() => onOpen(o)} aria-label={f.insights.open(o.title)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.035]">
        <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: SOURCE_COLOR[calendarOf(o.meeting)] }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.88rem] font-medium">{children}</span>
          <span className="mt-0.5 block truncate text-[0.76rem] text-white/50">{when}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-white/35" aria-hidden />
      </button>
    </li>
  );
}

function PairCard({
  id,
  icon,
  tone,
  title,
  hint,
  empty,
  pairs,
  zone,
  onOpen,
  text,
}: {
  id: string;
  icon: ReactNode;
  tone: string;
  title: string;
  hint?: string;
  empty: string;
  pairs: Pair[];
  zone: string;
  onOpen: (o: Occurrence) => void;
  text: (p: Pair) => string;
}) {
  return (
    <section aria-labelledby={id} className="surface self-start overflow-hidden rounded-2xl" data-insights-pairs={id}>
      <Heading id={id} icon={<span className={tone}>{icon}</span>} title={title} trailing={pairs.length ? String(pairs.length) : undefined} />
      <div className="px-4 py-4 sm:px-5">
        {hint && <p className="mb-3 text-[0.78rem] text-white/50">{hint}</p>}
        {pairs.length === 0 ? (
          <p className="text-[0.85rem] text-white/60">{empty}</p>
        ) : (
          <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06]">
            {pairs.map((p) => (
              <Row key={`${p.first.meeting.id}-${p.first.key}-${p.second.meeting.id}-${p.second.key}`} o={p.second} zone={zone} onOpen={onOpen}>
                {text(p)}
              </Row>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function MeetingList({ title, icon, items, zone, onOpen }: { title: string; icon: ReactNode; items: Occurrence[]; zone: string; onOpen: (o: Occurrence) => void }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-[0.85rem] font-medium text-white/80">
        <span aria-hidden className="text-white/55 [&>svg]:h-4 [&>svg]:w-4">
          {icon}
        </span>
        {title}
      </p>
      <ul className="mt-2 divide-y divide-white/[0.06] rounded-xl border border-white/[0.06]">
        {items.map((o) => (
          <Row key={`${o.meeting.id}-${o.key}`} o={o} zone={zone} onOpen={onOpen}>
            {o.title}
          </Row>
        ))}
      </ul>
    </div>
  );
}

/* ---------- AI suggestions ---------- */

type AiState = { status: "idle" } | { status: "sending" } | { status: "done"; reply: string; proposed: number } | { status: "failed"; reason: "quota" | "verify" | "failed" };

function AiSuggestions({ period }: { period: InsightPeriod }) {
  const a = useA();
  const f = useF();
  const t = f.insights;
  const lang = useLang();
  const online = useOnline();
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState<AiState>({ status: "idle" });

  const send = async () => {
    setAsking(false);
    setState({ status: "sending" });
    try {
      const r = await askAssistant(period === "week" ? t.aiPromptWeek : t.aiPromptMonth, lang);
      setState({ status: "done", ...r });
    } catch (err) {
      setState({ status: "failed", reason: err instanceof AssistantError ? err.reason : "failed" });
    }
  };

  return (
    <section aria-labelledby="ins-ai" className="surface overflow-hidden rounded-2xl" data-insights-ai>
      <Heading id="ins-ai" icon={<Sparkles />} title={t.aiTitle} />
      <div className="px-4 py-4 sm:px-5">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#7c6cf0]/15 text-[#a99cf6]">
            <Lightbulb className="h-[18px] w-[18px]" />
          </span>
          <p className="text-[0.86rem] text-white/65">{t.aiDescription}</p>
        </div>

        {state.status === "sending" ? (
          <p role="status" className="mt-4 flex items-center gap-2.5 text-[0.88rem] text-white/70">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {t.aiSending}
          </p>
        ) : (
          <Button variant="detail" className="mt-4" onClick={() => setAsking(true)} disabled={!online} data-ai-suggest>
            <Sparkles className="h-4 w-4" aria-hidden />
            {t.aiButton}
          </Button>
        )}
        {!online && <p className="mt-2 text-[0.78rem] text-white/50">{t.aiOffline}</p>}

        {state.status === "failed" && (
          <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-accent/40 bg-accent/[0.08] px-3.5 py-3 text-[0.86rem]" data-ai-error>
            <span className="min-w-0 flex-1">{t.aiErrors[state.reason]}</span>
            {online && state.reason === "failed" && (
              <button type="button" className="font-semibold text-accent-soft hover:underline" onClick={() => void send()}>
                {t.aiRetry}
              </button>
            )}
          </div>
        )}

        {state.status === "done" && (
          <div aria-live="polite" className="mt-4 rounded-xl bg-white/[0.05] px-4 py-3.5" data-ai-reply>
            <p className="text-[0.82rem] font-semibold">{t.aiReplyTitle}</p>
            <p className="mt-2 text-[0.9rem] whitespace-pre-wrap text-white/85">{state.reply}</p>
            {state.proposed > 0 && <p className="mt-2 text-[0.8rem] text-white/55">{t.aiProposed(state.proposed)}</p>}
          </div>
        )}
      </div>

      {asking && (
        <Dialog
          title={t.aiConfirmTitle}
          size="sm"
          onClose={() => setAsking(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setAsking(false)}>
                {a.common.cancel}
              </Button>
              <Button variant="primary" onClick={() => void send()} data-ai-confirm data-autofocus>
                {t.aiConfirm}
              </Button>
            </>
          }
        >
          <p className="text-[0.9rem] text-white/80">{t.aiConfirmUsage}</p>
          <p className="mt-3 text-[0.85rem] text-white/60">{t.aiConfirmPrivacy}</p>
        </Dialog>
      )}
    </section>
  );
}
