"use client";

/*
 * The Profile settings the website gained from the app in W1:
 * - AI actions: the plan's allowance and what is used (src/lib/agenda/usage.ts).
 * - Verify email: resend the email, "I verified".
 * - Notifications from Meeting Guard AI: the server's push switches and quiet hours (pushSettings),
 *   the same for every phone and computer of the account.
 * - Directions: the maps app for the Directions buttons (this browser).
 * - Privacy: usage statistics (this browser; src/lib/agenda/usageStats.ts).
 */

import { useEffect, useState } from "react";
import { BellRing, ChartNoAxesColumn, Map as MapIcon, Moon, Sparkles } from "lucide-react";
import { ChoiceChips, Switch } from "./form";
import { Button, useToast } from "./ui";
import { MAPS_APPS, mapsApp, setMapsApp, type MapsApp } from "@/lib/agenda/directions";
import { useF } from "@/lib/agenda/featuresI18n";
import { useNow } from "@/lib/agenda/hooks";
import { effectivePlan } from "@/lib/agenda/plans";
import { checkVerified, displayZone, pushSettings, readUsageCounters, resendVerification, setUsageStats, useAgenda, type PushSettings } from "@/lib/agenda/store";
import { dayKey, fmtDay } from "@/lib/agenda/time";
import { meterOf, type Meter, type UsageCounters } from "@/lib/agenda/usage";
import { statsChoice } from "@/lib/agenda/usageStats";
import { useLang } from "@/lib/language";

const panel = "surface rounded-2xl p-5 sm:p-6";
const tile = "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-white/75 [&>svg]:h-[18px] [&>svg]:w-[18px]";

/* ---------- AI actions ---------- */

export function AiActionsMeter() {
  const f = useF().usage;
  const s = useAgenda();
  const lang = useLang();
  const now = useNow();
  const [counters, setCounters] = useState<UsageCounters | "failed" | null>(null);
  const uid = s.user?.uid;

  useEffect(() => {
    let live = true;
    readUsageCounters().then(
      (c) => live && setCounters(c),
      () => live && setCounters("failed"),
    );
    return () => {
      live = false;
    };
  }, [uid]);

  const plan = effectivePlan(s.entitlement, now);
  const meter: Meter | null = counters && counters !== "failed" ? meterOf(plan, s.entitlement.startedAt, counters, now) : null;
  const day = (iso: string) => fmtDay(dayKey(new Date(iso), displayZone(s)), lang, { day: "numeric", month: "long", year: "numeric" });
  const fraction = meter && meter.limit > 0 ? Math.min(1, meter.used / meter.limit) : 0;

  return (
    <div className={panel} data-ai-meter>
      <div className="flex items-start gap-4">
        <span aria-hidden className={tile}>
          <Sparkles />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.86rem] text-white/60">{f.lead}</p>
          {counters === null && <p className="mt-3 text-[0.85rem] text-white/50">...</p>}
          {counters === "failed" && <p className="mt-3 text-[0.85rem] text-white/60">{f.loadFailed}</p>}
          {meter && (
            <>
              <p className="mt-3 text-[1.05rem] font-semibold tabular-nums" data-ai-meter-used>
                {f.used(meter.used, meter.limit)}
              </p>
              <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.07]">
                <div className={`h-full rounded-full ${fraction >= 1 ? "bg-accent" : "bg-white/70"}`} style={{ width: `${Math.round(fraction * 100)}%` }} />
              </div>
              <p className="mt-2 text-[0.8rem] text-white/55">
                {meter.kind === "notStarted" ? f.windowNotStarted : meter.kind === "window" ? `${f.windowEnds(day(meter.endsAt))} · ${f.today(meter.today, meter.perDay)}` : f.resets(day(meter.renewsAt))}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Verify email ---------- */

export function VerifyEmailActions() {
  const f = useF().verify;
  const lang = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState<"" | "resend" | "check">("");
  return (
    <div className="mt-3 flex flex-wrap gap-2" data-verify-actions>
      <Button
        className="h-9! px-3! text-[0.82rem]!"
        busy={busy === "resend"}
        disabled={!!busy}
        onClick={async () => {
          setBusy("resend");
          try {
            await resendVerification(lang);
            toast(f.resent);
          } catch {
            toast(f.failed, { tone: "error" });
          }
          setBusy("");
        }}
      >
        {f.resend}
      </Button>
      <Button
        variant="ghost"
        className="h-9! px-3! text-[0.82rem]!"
        busy={busy === "check"}
        disabled={!!busy}
        onClick={async () => {
          setBusy("check");
          try {
            toast((await checkVerified()) ? f.verified : f.still);
          } catch {
            toast(f.failed, { tone: "error" });
          }
          setBusy("");
        }}
      >
        {f.check}
      </Button>
    </div>
  );
}

/* ---------- Notifications from Meeting Guard AI ---------- */

export function ServerNotifications() {
  const f = useF().settings;
  const toast = useToast();
  const uid = useAgenda().user?.uid;
  const [settings, setSettings] = useState<PushSettings | "failed" | null>(null);
  const [saving, setSaving] = useState<keyof PushSettings | null>(null);

  useEffect(() => {
    let live = true;
    pushSettings().then(
      (v) => live && setSettings(v),
      () => live && setSettings("failed"),
    );
    return () => {
      live = false;
    };
  }, [uid]);

  const change = async (key: keyof PushSettings, value: boolean) => {
    if (!settings || settings === "failed") return;
    const before = settings;
    setSettings({ ...settings, [key]: value });
    setSaving(key);
    try {
      setSettings(await pushSettings({ [key]: value }));
    } catch {
      setSettings(before);
      toast(f.pushSaveFailed, { tone: "error" });
    }
    setSaving(null);
  };

  const rows: { key: keyof PushSettings; label: string; hint?: string }[] = [
    { key: "assistant", label: f.pushAssistant },
    { key: "guests", label: f.pushGuests },
    { key: "summaries", label: f.pushSummaries },
    { key: "quietHours", label: f.pushQuiet, hint: f.pushQuietHint },
  ];

  return (
    <div className={`${panel} mt-3`} data-push-settings>
      <div className="flex items-start gap-4">
        <span aria-hidden className={tile}>
          <BellRing />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.95rem] font-medium">{f.pushTitle}</p>
          <p className="text-[0.82rem] text-white/55">{f.pushDescription}</p>
        </div>
      </div>
      {settings === "failed" && <p className="mt-4 text-[0.85rem] text-white/60">{f.pushLoadFailed}</p>}
      {settings && settings !== "failed" && (
        <ul className="mt-4 space-y-3.5">
          {rows.map((r) => (
            <li key={r.key} className={saving === r.key ? "opacity-70" : ""} data-push-setting={r.key}>
              <div className="flex items-center gap-2">
                {r.key === "quietHours" && <Moon className="h-4 w-4 shrink-0 text-white/50" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <Switch label={r.label} checked={settings[r.key]} onChange={(v) => void change(r.key, v)} />
                </div>
              </div>
              {r.hint && settings[r.key] && <p className="mt-1 text-[0.78rem] text-white/45">{r.hint}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- Directions ---------- */

export function DirectionsChoice() {
  const f = useF().settings;
  const [app, setApp] = useState<MapsApp>(() => mapsApp());
  return (
    <div className={panel} data-maps-choice>
      <div className="flex items-start gap-4">
        <span aria-hidden className={tile}>
          <MapIcon />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.95rem] font-medium">{f.mapsTitle}</p>
          <p className="mb-3 text-[0.82rem] text-white/55">{f.mapsHint}</p>
          <ChoiceChips
            label={f.mapsTitle}
            value={app}
            options={MAPS_APPS.map((m) => ({ value: m, label: f.maps[m] }))}
            onChange={(m) => {
              setMapsApp(m);
              setApp(m);
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* ---------- Usage statistics ---------- */

export function UsageStatsSetting() {
  const f = useF().settings;
  const toast = useToast();
  const [on, setOn] = useState(() => statsChoice().on);
  const [busy, setBusy] = useState(false);
  return (
    <div className={panel} data-usage-stats>
      <div className="flex items-start gap-4">
        <span aria-hidden className={tile}>
          <ChartNoAxesColumn />
        </span>
        <div className="min-w-0 flex-1">
          <div className={busy ? "opacity-70" : ""}>
            <Switch
              label={f.statsLabel}
              checked={on}
              onChange={async (v) => {
                if (busy) return;
                setBusy(true);
                try {
                  await setUsageStats(v);
                  setOn(v);
                } catch {
                  toast(f.statsSaveFailed, { tone: "error" });
                }
                setBusy(false);
              }}
            />
          </div>
          <p className="mt-1 text-[0.82rem] text-white/55">{f.statsDescription}</p>
        </div>
      </div>
    </div>
  );
}
