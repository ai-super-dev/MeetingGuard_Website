"use client";

/*
 * Your day: the app's "Good morning" screen (src/screens/home/GoodMorningScreen.tsx). Computed now
 * from the current meetings and tasks: the greeting, one summary line, today's meetings, the tasks
 * due today or overdue and, with the assistant on, the assistant's morning digest (matterDigest,
 * written by code on the server). "Go to my day" opens the dashboard.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeftRight, Bot, CalendarCheck, ChevronRight, MailCheck, Volume2, VolumeX } from "lucide-react";
import { AgendaFrame } from "@/components/agenda/Frame";
import { suggestedTime, useMeetingFlows } from "@/components/agenda/MeetingFlows";
import { TaskEditor, type TaskDraft } from "@/components/agenda/TaskDialogs";
import { TasksCard, Today } from "@/views/agenda/DashboardPage";
import { dayPeriodOf, firstNameOf, todayTimeline, type TimelineItem } from "@/lib/agenda/dashboard";
import { useF } from "@/lib/agenda/featuresI18n";
import { useNow } from "@/lib/agenda/hooks";
import { useA } from "@/lib/agenda/i18n";
import { assistantShown, digestHasNews, DIGEST_PARTS, matters, type Digest, type DigestPart } from "@/lib/agenda/matters";
import { expandAll } from "@/lib/agenda/recurrence";
import { displayZone, useAgenda } from "@/lib/agenda/store";
import { addDays, dayKey, dayStart, fmtDay, fmtTime, zoned } from "@/lib/agenda/time";
import type { Occurrence } from "@/lib/agenda/types";
import { useHref, useLang } from "@/lib/language";
import { canSpeak, speak, stopSpeaking, useSpeaking } from "@/lib/agenda/useVoice";

export function TodayPage() {
  const f = useF();
  return (
    <AgendaFrame title={f.today.title}>
      <YourDay />
    </AgendaFrame>
  );
}

/** The summary line, as the app's goodMorningSummary: cancelled meetings do not count. */
export function daySummary(timeline: readonly TimelineItem[]): { kind: "none" | "allDay" | "meetings"; count: number; first: Date | null } {
  const live = timeline.filter((i) => i.occurrence.meeting.status !== "cancelled");
  const timed = live.filter((i) => !i.occurrence.meeting.allDay);
  if (live.length === 0) return { kind: "none", count: 0, first: null };
  if (timed.length === 0) return { kind: "allDay", count: live.length, first: null };
  return { kind: "meetings", count: live.length, first: timed[0].occurrence.start };
}

function YourDay() {
  const a = useA();
  const f = useF();
  const s = useAgenda();
  const lang = useLang();
  const href = useHref();
  const now = useNow();
  const zone = displayZone(s);
  const today = dayKey(new Date(now), zone);
  const flows = useMeetingFlows();
  const [task, setTask] = useState<TaskDraft | null>(null);

  const occs = useMemo(() => expandAll(s.meetings, dayStart(addDays(today, -1), zone), dayStart(addDays(today, 2), zone)), [s.meetings, today, zone]);
  const timeline = useMemo(() => todayTimeline(occs, today, zone, now), [occs, today, zone, now]);
  const summary = daySummary(timeline);

  const salute = a.dashboard.greeting[dayPeriodOf(zoned(new Date(now), zone).h)];
  const name = firstNameOf(s.user?.name);
  const line =
    summary.kind === "none" ? f.today.noMeetings : summary.kind === "allDay" ? f.today.allDayOnly(summary.count) : f.today.meetings(summary.count, fmtTime(summary.first as Date, lang, zone));

  const details = (o: Occurrence) => flows.details({ id: o.meeting.id, key: o.key });
  const newMeeting = () => flows.newMeeting(today, suggestedTime(today, today, now, zone));

  return (
    <div className="mx-auto w-full max-w-[860px] space-y-5" data-your-day>
      <header>
        <h2 className="text-[1.7rem] leading-tight font-bold tracking-[-0.02em] sm:text-[2rem]" data-day-greeting>
          {name ? `${salute}, ${name}` : salute}
        </h2>
        <p className="mt-1 text-[1rem] text-white/65 first-letter:uppercase">{fmtDay(today, lang, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
        <p className="mt-4 text-[1rem] text-white/85" data-day-summary>
          {line}
        </p>
      </header>

      {timeline.length > 0 && <Today items={timeline} zone={zone} onOpen={details} onNew={newMeeting} />}

      <TasksCard today={today} now={now} zone={zone} onOpen={(t) => setTask({ id: t.id })} onNew={() => setTask({})} />

      {assistantShown() && <DigestCard zone={zone} />}

      <div className="flex justify-end">
        <Link href={href("/app")} data-day-done className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-inverse px-5 text-[0.88rem] font-medium text-on-inverse transition-colors hover:bg-inverse-hover">
          {f.today.goToDay}
        </Link>
      </div>

      {task && <TaskEditor draft={task} onClose={() => setTask(null)} />}
      {flows.dialogs}
    </div>
  );
}

const PART_ICON: Record<DigestPart, typeof AlertCircle> = { needsYou: AlertCircle, moved: ArrowLeftRight, followUps: MailCheck, meetings: CalendarCheck };
const MAX_LINES = 3;

/**
 * The assistant's morning digest, as the app's GoodMorningAssistantCard: read once per visit; while
 * it loads, or when it can't be read, nothing shows; a digest with nothing in it shows nothing.
 * A line about a request opens it in the assistant.
 */
function DigestCard({ zone }: { zone: string }) {
  const f = useF();
  const s = useAgenda();
  const lang = useLang();
  const href = useHref();
  const [digest, setDigest] = useState<Digest | null>(null);
  const uid = s.user?.uid;
  // "Read aloud" (W4): the digest's own spoken text, in this computer's voice; the same button stops it
  const speaking = useSpeaking();
  const [reading, setReading] = useState(false);
  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    matters
      .digest(lang, zone)
      .then((d) => alive && setDigest(d))
      .catch(() => {
        // nothing to tell: the card just stays away
      });
    return () => {
      alive = false;
    };
    // one read per visit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  if (!digest || !digestHasNews(digest)) return null;
  const home = href("/app/assistant");
  return (
    <section aria-labelledby="day-digest" data-day-digest className="surface overflow-hidden rounded-2xl">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3 sm:px-5">
        <Bot className="h-[18px] w-[18px] text-white/60" aria-hidden />
        <h2 id="day-digest" className="min-w-0 flex-1 text-[0.98rem] font-semibold">
          {f.today.assistantTitle}
        </h2>
        {digest.spoken.trim() && canSpeak() && (
          <button
            type="button"
            onClick={() => {
              if (reading && speaking) {
                stopSpeaking();
                setReading(false);
                return;
              }
              setReading(true);
              void speak(digest.spoken, lang, { onEnd: () => setReading(false) });
            }}
            aria-pressed={reading && speaking}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[0.8rem] font-medium text-white/80 hover:border-white/30 hover:text-white"
            data-digest-read
          >
            {reading && speaking ? <VolumeX className="h-3.5 w-3.5" aria-hidden /> : <Volume2 className="h-3.5 w-3.5" aria-hidden />}
            {reading && speaking ? f.today.stopTalking : f.today.readAloud}
          </button>
        )}
      </div>
      <div className="space-y-4 px-4 py-4 sm:px-5">
        {digest.needsYou > 0 && <p className="text-[0.95rem]">{f.today.assistantNeeds(digest.needsYou)}</p>}
        {DIGEST_PARTS.map((key) => {
          const items = digest.sections[key];
          if (items.length === 0) return null;
          const Icon = PART_ICON[key];
          return (
            <div key={key} data-digest-part={key}>
              <p className="flex items-center gap-2 text-[0.85rem] font-semibold">
                <Icon className={`h-4 w-4 ${key === "needsYou" ? "text-warm" : "text-accent-soft"}`} aria-hidden />
                <span className="flex-1">{f.today.digestParts[key]}</span>
                <span className={`rounded-full px-2 py-0.5 text-[0.72rem] font-medium ${key === "needsYou" ? "bg-warm/12 text-warm" : "bg-white/[0.07] text-white/60"}`}>{items.length}</span>
              </p>
              <ul className="mt-2 divide-y divide-white/[0.06] rounded-xl border border-white/[0.06]">
                {items.slice(0, MAX_LINES).map((item, i) => {
                  const body = (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.88rem] font-medium">{item.title || "-"}</span>
                        {item.text && <span className="mt-0.5 block text-[0.8rem] text-white/55">{item.text}</span>}
                      </span>
                      {item.matterId && <ChevronRight className="h-4 w-4 shrink-0 text-white/40" aria-hidden />}
                    </>
                  );
                  return (
                    <li key={`${item.matterId ?? "all"}-${i}`}>
                      {item.matterId ? (
                        <Link href={`${home}?m=${encodeURIComponent(item.matterId)}`} className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-white/[0.035]">
                          {body}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 px-3.5 py-2.5">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <Link href={home} className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-[0.85rem] font-medium text-white/85 ring-1 ring-white/12 transition-colors hover:text-white hover:ring-white/25">
          <Bot className="h-4 w-4" aria-hidden />
          {f.today.openAssistant}
        </Link>
      </div>
    </section>
  );
}
