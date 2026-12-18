"use client";

/*
 * The dashboard's setup recommendation, as the app's SetupCard (src/screens/home/setupSteps.ts):
 * ONE step at a time, ranked by value, skipped when it doesn't apply. Verify the email (email
 * accounts only), connect a calendar (Google Calendar or Outlook), sync the tasks (To Do with
 * Outlook, Google Tasks with Google). "Not now" hides the step for 7 days; the second one hides
 * it for good. The snoozes are kept per account in this browser.
 */

import { useState } from "react";
import { CalendarDays, ListChecks, MailWarning, X } from "lucide-react";
import { Button, IconButton, useToast } from "./ui";
import { useF } from "@/lib/agenda/featuresI18n";
import { useNow } from "@/lib/agenda/hooks";
import { checkVerified, linkState, resendVerification, useAgenda, type AgendaState } from "@/lib/agenda/store";
import { useLang } from "@/lib/language";

export type SetupStepId = "verify_email" | "connect_calendar" | "sync_tasks";
export type SetupStep = { id: SetupStepId; provider?: "todo" | "gtasks" };
type Snoozes = Partial<Record<SetupStepId, { count: number; until: string }>>;

const SNOOZE_DAYS = 7;
const FOREVER_AFTER = 2;
const FOREVER = "9999-12-31T00:00:00.000Z";
const IDS: SetupStepId[] = ["verify_email", "connect_calendar", "sync_tasks"];
const key = (uid: string) => `mg-setup-snooze:${uid}`;

/** The steps that still apply, in order. */
export function pendingSteps(s: Pick<AgendaState, "user" | "prefs" | "meetings" | "zoom">): SetupStep[] {
  const steps: SetupStep[] = [];
  const user = s.user;
  if (user && user.providers.includes("password") && user.verified === false) steps.push({ id: "verify_email" });
  const links = linkState(s);
  const calendar = links.google || links.outlook;
  if (!calendar) steps.push({ id: "connect_calendar" });
  if (calendar && !s.prefs.todoListId && !s.prefs.gtasksListId) steps.push({ id: "sync_tasks", provider: links.outlook ? "todo" : "gtasks" });
  return steps;
}

export function readSnoozes(uid: string): Snoozes {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(uid)) ?? "{}");
    const out: Snoozes = {};
    if (typeof value !== "object" || value === null) return out;
    for (const id of IDS) {
      const e = (value as Record<string, unknown>)[id] as { count?: unknown; until?: unknown } | undefined;
      if (e && typeof e.count === "number" && e.count > 0 && typeof e.until === "string" && Number.isFinite(Date.parse(e.until))) out[id] = { count: e.count, until: e.until };
    }
    return out;
  } catch {
    return {};
  }
}

export function snooze(snoozes: Snoozes, id: SetupStepId, now: number): Snoozes {
  const count = (snoozes[id]?.count ?? 0) + 1;
  const until = count >= FOREVER_AFTER ? FOREVER : new Date(now + SNOOZE_DAYS * 86_400_000).toISOString();
  return { ...snoozes, [id]: { count, until } };
}

const snoozed = (snoozes: Snoozes, id: SetupStepId, now: number) => {
  const until = Date.parse(snoozes[id]?.until ?? "");
  return Number.isFinite(until) && until > now;
};

/** The one step to show, or null. */
export function useSetupStep() {
  const s = useAgenda();
  const uid = s.user?.uid ?? "";
  const [snoozes, setSnoozes] = useState<Snoozes>(() => (uid ? readSnoozes(uid) : {}));
  const now = useNow();
  const step = uid ? (pendingSteps(s).find((x) => !snoozed(snoozes, x.id, now)) ?? null) : null;
  const dismiss = (id: SetupStepId) => {
    const next = snooze(snoozes, id, Date.now());
    setSnoozes(next);
    try {
      localStorage.setItem(key(uid), JSON.stringify(next));
    } catch {}
  };
  return { step, dismiss };
}

export function SetupCard({ step, onDismiss }: { step: SetupStep; onDismiss: (id: SetupStepId) => void }) {
  const f = useF();
  const t = f.setup;
  const lang = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState<"" | "resend" | "check">("");

  const title = step.id === "verify_email" ? t.verifyTitle : step.id === "connect_calendar" ? t.calendarTitle : t.tasksTitle;
  const body = step.id === "verify_email" ? t.verifyBody : step.id === "connect_calendar" ? t.calendarBody : step.provider === "todo" ? t.tasksBodyTodo : t.tasksBodyGtasks;
  const Icon = step.id === "verify_email" ? MailWarning : step.id === "connect_calendar" ? CalendarDays : ListChecks;

  const resend = async () => {
    setBusy("resend");
    try {
      await resendVerification(lang);
      toast(f.verify.resent);
    } catch {
      toast(f.verify.failed, { tone: "error" });
    }
    setBusy("");
  };
  const check = async () => {
    setBusy("check");
    try {
      toast((await checkVerified()) ? f.verify.verified : f.verify.still, { tone: "ok" });
    } catch {
      toast(f.verify.failed, { tone: "error" });
    }
    setBusy("");
  };

  return (
    <section aria-labelledby="setup-title" className="surface relative overflow-hidden rounded-2xl px-4 py-4 sm:px-5" data-setup-card={step.id}>
      <IconButton label={t.notNow} onClick={() => onDismiss(step.id)} className="absolute top-2.5 right-2.5">
        <X className="h-4 w-4" />
      </IconButton>
      <div className="flex items-start gap-3.5 pr-8">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#7c6cf0]/15 text-[#a99cf6]">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[0.72rem] font-semibold tracking-[0.12em] text-white/50 uppercase">{t.eyebrow}</p>
          <h2 id="setup-title" className="mt-0.5 text-[0.98rem] font-semibold">
            {title}
          </h2>
          <p className="mt-1 text-[0.86rem] text-white/65">{body}</p>
          {step.id !== "verify_email" && <p className="mt-2 text-[0.8rem] text-white/50">{t.inApp}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {step.id === "verify_email" && (
              <>
                <Button variant="primary" busy={busy === "resend"} disabled={!!busy} onClick={() => void resend()} data-setup-resend>
                  {f.verify.resend}
                </Button>
                <Button busy={busy === "check"} disabled={!!busy} onClick={() => void check()} data-setup-check>
                  {f.verify.check}
                </Button>
              </>
            )}
            <Button variant="ghost" onClick={() => onDismiss(step.id)} data-setup-not-now>
              {t.notNow}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
