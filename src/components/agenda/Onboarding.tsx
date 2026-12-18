"use client";

/*
 * The first steps of a new account, as the app's onboarding: shown over the agenda while the
 * account's settings say onboardingCompleted: false (a new account made on the web or in the app
 * that hasn't finished them). Older accounts have no such field and never see it.
 *
 * 1. Welcome: language and the terms. 2. Calendars. 3. Alerts, and notifications on this
 * computer. 4. The AI assistant and the plan's allowance. 5. The first meeting.
 *
 * The step reached is kept in this browser, so a reload carries on where it was. Finishing saves
 * onboardingCompleted: true and the language to the account, the same record the app reads.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Bot, CalendarDays, CalendarPlus, Check, Sparkles } from "lucide-react";
import { ComputerNotificationsSetting } from "@/components/agenda/ComputerNotifications";
import { RadioRow } from "@/components/agenda/form";
import { Button, Dialog } from "@/components/agenda/ui";
import { useF } from "@/lib/agenda/featuresI18n";
import { useNow } from "@/lib/agenda/hooks";
import { useA } from "@/lib/agenda/i18n";
import { effectivePlan, FREE_ACTIONS_PER_MONTH, MONTHLY_AI_ACTIONS } from "@/lib/agenda/plans";
import { SIGNED_UP_KEY, updatePreferences, useAgenda } from "@/lib/agenda/store";
import type { AlertIntensity } from "@/lib/agenda/types";
import { useHref, useLang } from "@/lib/language";
import { localize, splitPath, type Lang } from "@/lib/routes";

const STEPS = 5;
const INTENSITIES: AlertIntensity[] = ["max", "medium", "light"];
const stepKey = (uid: string) => `mg-onboarding-step:${uid}`;

/** Mounted by the agenda frame; shows itself only while the account hasn't finished the first steps. */
export function Onboarding() {
  const s = useAgenda();
  // Finishing marks the account done at once on this page; the steps stay open until the server
  // has the change, so leaving the page right away can't bring them back next time.
  const [saving, setSaving] = useState("");
  if (!s.ready || !s.user) return null;
  if (s.prefs.onboardingCompleted !== false && saving !== s.user.uid) return null;
  return <Steps uid={s.user.uid} onSaving={(on) => setSaving(on ? s.user!.uid : "")} />;
}

function Steps({ uid, onSaving }: { uid: string; onSaving: (on: boolean) => void }) {
  const a = useA();
  const f = useF();
  const t = f.onboarding;
  const s = useAgenda();
  const lang = useLang();
  const href = useHref();
  const router = useRouter();
  const now = useNow();
  const { path } = splitPath(usePathname());

  const [step, setStep] = useState(() => {
    try {
      const n = Number(localStorage.getItem(stepKey(uid)));
      return Number.isInteger(n) && n >= 1 && n <= STEPS ? n : 1;
    } catch {
      return 1;
    }
  });
  const [terms, setTerms] = useState(step > 1);
  const [termsError, setTermsError] = useState(false);
  const [busy, setBusy] = useState<"" | "finish" | "create">("");
  const [failed, setFailed] = useState(false);
  const [signedUp] = useState(() => {
    try {
      return sessionStorage.getItem(SIGNED_UP_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(stepKey(uid), String(step));
    } catch {}
  }, [uid, step]);

  const plan = effectivePlan(s.entitlement, now);

  const go = (n: number) => {
    if (step === 1 && n > 1 && !terms) {
      setTermsError(true);
      return;
    }
    setFailed(false);
    setStep(n);
  };

  const finish = async (then: "agenda" | "create") => {
    setBusy(then === "create" ? "create" : "finish");
    setFailed(false);
    onSaving(true);
    try {
      await updatePreferences({ onboardingCompleted: true, language: lang });
      try {
        localStorage.removeItem(stepKey(uid));
        sessionStorage.removeItem(SIGNED_UP_KEY);
      } catch {}
      // the dashboard opens a new meeting for ?new=meeting (src/views/agenda/DashboardPage.tsx)
      if (then === "create") router.push(`${href("/app")}?new=meeting`);
    } catch {
      setBusy("");
      setFailed(true);
    } finally {
      onSaving(false);
    }
  };

  const setIntensity = (alertIntensity: AlertIntensity) => {
    void updatePreferences({ alertIntensity }).catch(() => setFailed(true));
  };

  const icon = "grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.07] text-white/80 [&>svg]:h-6 [&>svg]:w-6";
  const title = [t.welcomeTitle, t.calendarsTitle, t.alertsTitle, t.assistantTitle, t.firstTitle][step - 1];

  return (
    <Dialog title={title} plain labelId="onboarding-title" size="md" onClose={() => {}} closable={false} backdrop="backdrop:bg-black/70 backdrop:backdrop-blur-[3px]">
      <div className="px-6 pt-6 pb-5 sm:px-8 sm:pt-8" data-onboarding data-onboarding-step={step}>
        <div className="flex items-center gap-1.5" aria-hidden>
          {Array.from({ length: STEPS }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-white/80" : "bg-white/12"}`} />
          ))}
        </div>
        <p className="mt-3 text-[0.75rem] font-medium tracking-[0.08em] text-white/50 uppercase">{t.step(step, STEPS)}</p>

        <div className="mt-5">
          {step === 1 && (
            <>
              <span aria-hidden className={icon}>
                <Sparkles />
              </span>
              <h2 id="onboarding-title" className="mt-4 text-[1.4rem] leading-tight font-semibold tracking-[-0.01em]">
                {t.welcomeTitle}
              </h2>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-white/65">{t.welcomeBody}</p>
              {signedUp && (
                <p role="status" className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[0.85rem] text-white/75" data-onboarding-signed-up>
                  {f.signUp.sent(signedUp)}
                </p>
              )}
              <p className="mt-5 text-[0.8rem] font-medium text-white/65">{t.language}</p>
              <div role="radiogroup" aria-label={t.language} className="mt-2 grid grid-cols-2 gap-2">
                {(["en", "es"] as Lang[]).map((l) => (
                  <Link
                    key={l}
                    href={localize(path, l)}
                    hrefLang={l}
                    role="radio"
                    aria-checked={lang === l}
                    data-onboarding-lang={l}
                    className={`flex h-11 items-center justify-center gap-2 rounded-lg border text-[0.9rem] font-medium transition-colors ${lang === l ? "border-white/60 bg-white/[0.08]" : "border-white/12 hover:border-white/30"}`}
                  >
                    {lang === l && <Check className="h-4 w-4" aria-hidden />}
                    {l === "en" ? "English" : "Español"}
                  </Link>
                ))}
              </div>
              <label className="mt-5 flex items-start gap-3 text-[0.86rem] text-white/75">
                <input
                  type="checkbox"
                  checked={terms}
                  onChange={(e) => {
                    setTerms(e.target.checked);
                    setTermsError(false);
                  }}
                  aria-invalid={termsError || undefined}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#4f8df9]"
                  data-onboarding-terms
                />
                <span>
                  {(() => {
                    const [before, middle, after] = splitTerms(t.terms("\u0000", "\u0001"));
                    return (
                      <>
                        {before}
                        <a href={href("/terms-of-service")} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                          {t.termsLink}
                        </a>
                        {middle}
                        <a href={href("/privacy-policy")} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                          {t.privacyLink}
                        </a>
                        {after}
                      </>
                    );
                  })()}
                </span>
              </label>
              {termsError && (
                <p role="alert" className="mt-2 text-[0.8rem] text-accent-soft">
                  {t.termsRequired}
                </p>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <span aria-hidden className={icon}>
                <CalendarDays />
              </span>
              <h2 id="onboarding-title" className="mt-4 text-[1.4rem] leading-tight font-semibold">
                {t.calendarsTitle}
              </h2>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-white/65">{t.calendarsBody}</p>
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[0.86rem] leading-relaxed text-white/75">{t.calendarsHow}</p>
              <p className="mt-3 text-[0.82rem] text-white/50">{t.calendarsLater}</p>
            </>
          )}

          {step === 3 && (
            <>
              <span aria-hidden className={icon}>
                <Bell />
              </span>
              <h2 id="onboarding-title" className="mt-4 text-[1.4rem] leading-tight font-semibold">
                {t.alertsTitle}
              </h2>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-white/65">{t.alertsBody}</p>
              <div role="radiogroup" aria-label={a.alertForm.intensity} className="mt-4 space-y-1" data-onboarding-intensity>
                {INTENSITIES.map((i) => (
                  <RadioRow key={i} on={s.prefs.alertIntensity === i} onClick={() => setIntensity(i)} title={a.alertForm.level[i].title} description={a.alertForm.level[i].description} />
                ))}
              </div>
              <p className="mt-5 text-[0.86rem] text-white/65">{t.alertsComputer}</p>
              <ComputerNotificationsSetting />
            </>
          )}

          {step === 4 && (
            <>
              <span aria-hidden className={icon}>
                <Bot />
              </span>
              <h2 id="onboarding-title" className="mt-4 text-[1.4rem] leading-tight font-semibold">
                {t.assistantTitle}
              </h2>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-white/65">{t.assistantBody}</p>
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[0.88rem] text-white/80" data-onboarding-allowance>
                {plan === "free" ? t.allowanceFree : t.allowancePaid(MONTHLY_AI_ACTIONS[plan] ?? FREE_ACTIONS_PER_MONTH)}
              </p>
              <p className="mt-3 text-[0.82rem] text-white/50">{t.assistantWhere}</p>
            </>
          )}

          {step === 5 && (
            <>
              <span aria-hidden className={icon}>
                <CalendarPlus />
              </span>
              <h2 id="onboarding-title" className="mt-4 text-[1.4rem] leading-tight font-semibold">
                {t.firstTitle}
              </h2>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-white/65">{t.firstBody}</p>
            </>
          )}
        </div>

        {failed && (
          <p role="alert" className="mt-4 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-[0.85rem]">
            {t.saveFailed}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] px-6 py-4 sm:px-8">
        {step > 1 && (
          <Button variant="ghost" onClick={() => go(step - 1)} disabled={!!busy} data-onboarding-back>
            {t.back}
          </Button>
        )}
        <span className="flex-1" />
        {step < STEPS ? (
          <Button variant="primary" onClick={() => go(step + 1)} data-onboarding-next data-autofocus>
            {t.next}
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={() => void finish("agenda")} busy={busy === "finish"} disabled={!!busy} data-onboarding-finish>
              {t.finish}
            </Button>
            <Button variant="meeting" onClick={() => void finish("create")} busy={busy === "create"} disabled={!!busy} data-onboarding-create data-autofocus>
              {t.firstCreate}
            </Button>
          </>
        )}
      </div>
    </Dialog>
  );
}

/** The terms sentence around its two links (marked \u0000 and \u0001). */
function splitTerms(text: string): [string, string, string] {
  const [before, rest = ""] = text.split("\u0000");
  const [middle, after = ""] = rest.split("\u0001");
  return [before, middle, after];
}
