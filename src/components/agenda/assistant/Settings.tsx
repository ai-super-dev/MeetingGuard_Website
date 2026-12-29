"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { ArrowLeft, AtSign, Link2Off, Mail, Minus, Plus, Save } from "lucide-react";
import { useAs } from "@/lib/agenda/assistantI18n";
import { matters, prefsValid, SIGNATURE_CHARS, type AssistantSettings, type Lang, type MailboxStatus, type MatterPrefs, type MatterUsageMeter } from "@/lib/agenda/matters";
import { ChoiceChips, Switch, ToggleChip } from "../form";
import { Button, IconButton, inputClass, Segmented, useToast } from "../ui";
import { COMPLETION, returnToHere } from "@/lib/agenda/webReturn";
import { ConfirmDialog, LineBox, Note, Panel, useErrorText } from "./shared";
import { UsageMeter } from "./Usage";

/*
 * The assistant's settings on the web (A7), the same as the app's Assistant
 * settings: the assistant's address and the connected Microsoft mailbox, the
 * follow-ups, working hours and days, how the emails are written and how the
 * owner is kept informed, the defaults of new matters, and the usage meter.
 * Saved with matterSettings, which checks every value again. Working hours and
 * the signature apply to every matter at once; the rest to new matters, or to
 * the running ones too when the owner asks (confirmed once more).
 * W4: the mailbox is connected here too. Microsoft's sign-in comes back to the
 * assistant's page with "#mailbox=..." (the page opens these settings and
 * hands that over as `mailboxReturn`), and a "pending" result is finished
 * with its one-time code (matterMailbox complete). Where the server cannot
 * send the browser back (any address but the live site and staging), the
 * mailbox is connected in the app, as before.
 *
 * Leaving with changes not saved: the page that shows these settings asks
 * first, whichever way the owner leaves (its back arrow, the list of matters,
 * the menu, the language, the browser's Back); this view only reports whether
 * something is unsaved (onDirtyChange). Closing or reloading the tab gets the
 * browser's own question.
 */

const DAYS = [1, 2, 3, 4, 5, 6, 0] as const;
const LENGTHS = [null, 3, 7, 14, 30] as const;
const MEETING_MINUTES = [15, 30, 45, 60] as const;
const BRIEFING_MINUTES = [0, 15, 30, 60] as const;

/** One-time codes already used in this tab (a view shown twice must not use one again). */
const usedCodes = new Set<string>();

const same = (a: MatterPrefs, b: MatterPrefs) => JSON.stringify(a) === JSON.stringify(b);
/** The choices, plus the saved value when it was set to another one elsewhere. */
const withCurrent = <T extends number | null>(list: readonly T[], current: T) => (list.includes(current) ? [...list] : [...list, current]);

function Hint({ children }: { children: ReactNode }) {
  return <p className="-mt-1 mb-3 text-[0.82rem] leading-relaxed text-white/55">{children}</p>;
}

function Label({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} className="mt-4 mb-2 text-[0.84rem] font-medium text-white/80">
      {children}
    </p>
  );
}

/** A number with minus and plus buttons (the app's stepper). */
function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const t = useAs();
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span id={id} className="text-[0.88rem]">
        {label}
      </span>
      <div role="group" aria-labelledby={id} className="flex items-center rounded-lg border border-white/12 bg-white/[0.03]">
        <IconButton label={`${t.settings.less}: ${label}`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="h-9! w-9! rounded-r-none">
          <Minus className="h-4 w-4" />
        </IconButton>
        <output aria-live="polite" className="w-10 text-center text-[0.95rem] font-semibold tabular-nums">
          {value}
        </output>
        <IconButton label={`${t.settings.more}: ${label}`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="h-9! w-9! rounded-l-none">
          <Plus className="h-4 w-4" />
        </IconButton>
      </div>
    </div>
  );
}

/** A time of day ("09:00"), with the browser's own time field. */
function TimeField({ label, value, onChange, invalid }: { label: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1.5 block text-[0.8rem] font-medium text-white/65">
        {label}
      </label>
      <input
        id={id}
        type="time"
        step={60}
        required
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => /^\d{2}:\d{2}$/.test(e.target.value) && onChange(e.target.value)}
        className={`${inputClass} tabular-nums`}
      />
    </div>
  );
}

export function SettingsView({
  settings,
  openMatters,
  lang,
  zone,
  onBack,
  onSaved,
  onDirtyChange,
  mailboxReturn = null,
}: {
  settings: AssistantSettings;
  /** What Microsoft's mailbox sign-in came back with ("#mailbox=..."), when it just did. */
  mailboxReturn?: URLSearchParams | null;
  /** The matters running right now (the live list), for "also change my running matters". */
  openMatters: number;
  lang: Lang;
  zone: string;
  /** The back arrow; the page asks first when something is not saved. */
  onBack: () => void;
  onSaved: (settings: AssistantSettings) => void;
  /** Whether something is not saved yet, so the page can ask before the owner leaves. */
  onDirtyChange: (dirty: boolean) => void;
}) {
  const t = useAs();
  const toast = useToast();
  const errorText = useErrorText();
  const [saved, setSaved] = useState<MatterPrefs>(settings.prefs);
  const [prefs, setPrefs] = useState<MatterPrefs>(settings.prefs);
  const [applyToOpen, setApplyToOpen] = useState(false);
  const [busy, setBusy] = useState<"save" | "mailbox" | null>(null);
  const [ask, setAsk] = useState<"apply" | "disconnect" | null>(null);
  const [mailbox, setMailbox] = useState<MailboxStatus | null>(null);
  const [usage, setUsage] = useState<MatterUsageMeter | null>(null);
  // the page Microsoft's sign-in comes back to (none outside the live site and staging)
  const [backHere] = useState(() => returnToHere());

  const set = <K extends keyof MatterPrefs>(key: K, value: MatterPrefs[K]) => setPrefs((current) => ({ ...current, [key]: value }));
  // "also change my running matters" only counts while matters are running (the last one may have ended meanwhile)
  const apply = applyToOpen && openMatters > 0;
  const dirty = !same(prefs, saved) || apply;
  const hoursBad = prefs.workStart >= prefs.workEnd;

  // the page asks before leaving while something is not saved; gone with this view
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  // the mailbox and the meter are conveniences: a failed read just leaves them out
  useEffect(() => {
    let gone = false;
    const readMailbox = () =>
      matters.mailbox().then(
        (m) => !gone && setMailbox(m),
        () => undefined,
      );
    const result = mailboxReturn?.get("mailbox") ?? null;
    const code = mailboxReturn?.get("completion") ?? "";
    if (result === "pending" && COMPLETION.mailbox.test(code) && !usedCodes.has(code)) {
      usedCodes.add(code);
      matters.completeMailbox(code).then(
        (r) => {
          if (gone) return;
          setMailbox(r.status);
          toast(r.completed === "connected" ? t.mailbox.connected : t.mailbox.notConnected, { tone: r.completed === "connected" ? "ok" : "error" });
        },
        (error) => {
          if (gone) return;
          toast(errorText(error), { tone: "error" });
          void readMailbox();
        },
      );
    } else {
      // denied, expired, failed or not allowed: nothing was connected
      if (result && result !== "pending") toast(t.mailbox.notConnected, { tone: "error" });
      void readMailbox();
    }
    matters.usage().then(
      (u) => !gone && setUsage(u),
      () => undefined,
    );
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, with what the sign-in came back with
  }, []);

  const doSave = async () => {
    setBusy("save");
    try {
      const result = await matters.saveSettings(prefs, zone, apply);
      setSaved(result.settings.prefs);
      setPrefs(result.settings.prefs);
      setApplyToOpen(false);
      onSaved(result.settings);
      toast(result.applied ? t.settings.applied(result.applied) : t.settings.saved);
    } catch (error) {
      toast(errorText(error), { tone: "error" });
    } finally {
      setBusy(null);
      setAsk(null);
    }
  };

  const save = () => {
    if (!prefsValid(prefs)) {
      toast(t.settings.invalid, { tone: "error" });
      return;
    }
    if (apply) setAsk("apply");
    else void doSave();
  };

  /** Opens Microsoft's sign-in; it comes back to this page. */
  const connect = async () => {
    if (!backHere) return;
    setBusy("mailbox");
    try {
      const r = await matters.connectMailbox(lang, backHere);
      if (r.authUrl) {
        // the page leaves for Microsoft and stays busy until it does
        window.location.assign(r.authUrl);
        return;
      }
      setMailbox(r.status);
      toast(t.mailbox.notConnected, { tone: "error" });
    } catch (error) {
      toast(errorText(error), { tone: "error" });
    }
    setBusy(null);
  };

  const disconnect = async () => {
    setBusy("mailbox");
    try {
      setMailbox(await matters.disconnectMailbox());
      toast(t.mailbox.disconnected);
    } catch (error) {
      toast(errorText(error), { tone: "error" });
    } finally {
      setBusy(null);
      setAsk(null);
    }
  };

  const toggleDay = (day: number) => {
    const has = prefs.workDays.includes(day);
    if (has && prefs.workDays.length === 1) return;
    set("workDays", has ? prefs.workDays.filter((d) => d !== day) : [...prefs.workDays, day].sort((x, y) => x - y));
  };

  const daysLabel = useId();

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <IconButton label={t.settings.back} onClick={onBack} disabled={busy !== null} className="mt-0.5">
          <ArrowLeft className="h-4 w-4" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.15rem] font-semibold">{t.settings.title}</h2>
          <p className="mt-0.5 text-[0.86rem] text-white/60">{t.settings.subtitle}</p>
        </div>
      </div>

      <Panel title={t.settings.identity}>
        <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
          <AtSign className="mt-0.5 h-4 w-4 shrink-0 text-white/55" aria-hidden />
          <div className="min-w-0">
            <p className="font-mono text-[0.86rem] break-all select-all">{settings.address}</p>
            <p className="mt-1 text-[0.78rem] leading-relaxed text-white/50">{t.settings.addressHint}</p>
          </div>
        </div>
        {mailbox?.available && (
          <div className="mt-3">
            <p className="mb-2 text-[0.84rem] font-medium text-white/80">{t.mailbox.title}</p>
            {mailbox.connected ? (
              <div className="space-y-3 rounded-xl border border-white/[0.08] p-3">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#4f8df9]" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[0.88rem] font-medium break-all">{t.mailbox.connectedAs(mailbox.address ?? "")}</p>
                    <p className="mt-0.5 text-[0.78rem] text-white/50">{t.mailbox.connectedHint}</p>
                  </div>
                </div>
                <Switch label={t.settings.sendFromMailbox} checked={prefs.sendFrom === "mailbox"} onChange={(on) => set("sendFrom", on ? "mailbox" : "assistant")} />
                <Button variant="ghost" onClick={() => setAsk("disconnect")} disabled={busy !== null} className="h-9 px-3 text-accent-soft! hover:bg-accent/10!">
                  <Link2Off className="h-4 w-4" aria-hidden />
                  {t.mailbox.disconnect}
                </Button>
              </div>
            ) : backHere ? (
              <div className="rounded-xl border border-white/[0.08] p-3" data-mailbox-connect>
                <p className="text-[0.82rem] leading-relaxed text-white/60">{t.mailbox.connectHint}</p>
                <Button onClick={() => void connect()} busy={busy === "mailbox"} disabled={busy !== null} className="mt-3">
                  <Mail className="h-4 w-4" aria-hidden />
                  {busy === "mailbox" ? t.mailbox.opening : t.mailbox.connect}
                </Button>
              </div>
            ) : (
              <Note>{t.mailbox.connectInApp}</Note>
            )}
          </div>
        )}
      </Panel>

      <Panel title={t.settings.followUps}>
        <Hint>{t.settings.followUpsHint}</Hint>
        <Stepper label={t.settings.everyDays} value={prefs.followUpEveryDays} min={1} max={14} onChange={(v) => set("followUpEveryDays", v)} />
        <Stepper label={t.settings.maxCount} value={prefs.followUpMaxCount} min={0} max={10} onChange={(v) => set("followUpMaxCount", v)} />
        <p className="mt-2 rounded-lg bg-white/[0.05] px-3 py-2 text-[0.84rem] text-white/80">
          {prefs.followUpMaxCount === 0 ? t.settings.followUpsOff : t.settings.followUpsSummary(prefs.followUpEveryDays, prefs.followUpMaxCount)}
        </p>
      </Panel>

      <Panel title={t.settings.hours}>
        <Hint>{t.settings.hoursHint}</Hint>
        <div className="flex gap-3">
          <TimeField label={t.settings.from} value={prefs.workStart} onChange={(v) => set("workStart", v)} invalid={hoursBad} />
          <TimeField label={t.settings.to} value={prefs.workEnd} onChange={(v) => set("workEnd", v)} invalid={hoursBad} />
        </div>
        {hoursBad && (
          <p role="alert" className="mt-2 text-[0.78rem] text-accent-soft">
            {t.settings.invalid}
          </p>
        )}
        <Label id={daysLabel}>{t.settings.workDays}</Label>
        <div role="group" aria-labelledby={daysLabel} className="flex flex-wrap gap-2">
          {DAYS.map((day) => (
            <ToggleChip key={day} on={prefs.workDays.includes(day)} onClick={() => toggleDay(day)}>
              {t.settings.days[day]}
            </ToggleChip>
          ))}
        </div>
      </Panel>

      <Panel title={t.settings.emails}>
        <Hint>{t.settings.emailsHint}</Hint>
        <p className="mb-2 text-[0.84rem] font-medium text-white/80">
          {t.settings.language}
        </p>
        <div className="max-w-full overflow-x-auto">
          <Segmented
            label={t.settings.language}
            value={prefs.emailLanguage}
            onChange={(v) => set("emailLanguage", v)}
            options={[
              { value: "auto", label: t.settings.languageAuto },
              { value: "en", label: t.settings.languageEn },
              { value: "es", label: t.settings.languageEs },
            ]}
          />
        </div>
        <div className="mt-4">
          <LineBox label={t.settings.signature} placeholder={t.settings.signaturePlaceholder} value={prefs.signature} onChange={(v) => set("signature", v.replace(/[\r\n]+/g, " "))} max={SIGNATURE_CHARS} />
        </div>
        <p className="mt-4 mb-2 text-[0.84rem] font-medium text-white/80">
          {t.settings.copy}
        </p>
        <div className="max-w-full overflow-x-auto">
          <Segmented
            label={t.settings.copy}
            value={prefs.copyOwner}
            onChange={(v) => set("copyOwner", v)}
            options={[
              { value: "cc", label: t.settings.copyCc },
              { value: "daily_summary", label: t.settings.copySummary },
            ]}
          />
        </div>
        <p className="mt-2 text-[0.78rem] text-white/50">{t.settings.copyHint}</p>
        {prefs.copyOwner === "daily_summary" && (
          <div className="mt-3 max-w-[200px]">
            <TimeField label={t.settings.summaryTime} value={prefs.summaryTime} onChange={(v) => set("summaryTime", v)} />
          </div>
        )}
      </Panel>

      <Panel title={t.settings.defaults}>
        <Hint>{t.settings.defaultsHint}</Hint>
        <Label>{t.settings.length}</Label>
        <ChoiceChips
          label={t.settings.length}
          value={prefs.defaultDays ?? 0}
          onChange={(v) => set("defaultDays", v === 0 ? null : v)}
          options={withCurrent(LENGTHS, prefs.defaultDays).map((d) => ({ value: d ?? 0, label: d === null ? t.settings.lengthAsk : t.settings.lengthDays(d) }))}
        />
        <Label>{t.settings.meeting}</Label>
        <ChoiceChips
          label={t.settings.meeting}
          value={prefs.meetingMinutes}
          onChange={(v) => set("meetingMinutes", v)}
          options={withCurrent(MEETING_MINUTES, prefs.meetingMinutes).map((m) => ({ value: m, label: t.settings.minutes(m) }))}
        />
        <Label>{t.settings.briefing}</Label>
        <ChoiceChips
          label={t.settings.briefing}
          value={prefs.briefingMinutes}
          onChange={(v) => set("briefingMinutes", v)}
          options={withCurrent(BRIEFING_MINUTES, prefs.briefingMinutes).map((m) => ({ value: m, label: m === 0 ? t.settings.briefingOff : t.settings.minutes(m) }))}
        />
        {openMatters > 0 ? (
          <div className="mt-5 rounded-xl border border-white/[0.08] p-3">
            <Switch label={t.settings.applyOpen(openMatters)} checked={apply} onChange={setApplyToOpen} />
            <p className="mt-1 text-[0.78rem] text-white/50">{t.settings.applyOpenHint}</p>
          </div>
        ) : (
          <p className="mt-4 text-[0.78rem] leading-relaxed text-white/50">{t.settings.appliesHint}</p>
        )}
      </Panel>

      {usage && (
        <Panel title={t.usage.title}>
          <UsageMeter usage={usage} lang={lang} />
        </Panel>
      )}

      {/* Save stays in reach while something changed (above the phone's tab bar) */}
      {dirty && (
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 lg:bottom-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-bar/95 p-3 shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl">
            <p className="w-full min-w-0 text-[0.84rem] text-white/75 sm:w-auto sm:flex-1">{t.settings.unsaved}</p>
            {/* on a phone the two buttons share one row */}
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <Button
                variant="ghost"
                className="px-2 whitespace-nowrap sm:px-4"
                onClick={() => {
                  setPrefs(saved);
                  setApplyToOpen(false);
                }}
                disabled={busy !== null}
              >
                {t.settings.discard}
              </Button>
              <Button variant="meeting" className="px-2 whitespace-nowrap sm:px-4" onClick={save} busy={busy === "save"} disabled={busy !== null || hoursBad}>
                <Save className="h-4 w-4 shrink-0" aria-hidden />
                {t.settings.save}
              </Button>
            </div>
          </div>
        </div>
      )}

      {ask === "apply" && (
        <ConfirmDialog
          title={t.settings.applyTitle}
          message={t.settings.applyMessage(openMatters)}
          confirm={t.settings.applyConfirm}
          keep={t.settings.applyCancel}
          danger={false}
          busy={busy === "save"}
          onConfirm={() => void doSave()}
          onClose={() => setAsk(null)}
        />
      )}
      {ask === "disconnect" && (
        <ConfirmDialog
          title={t.mailbox.disconnectTitle}
          message={t.mailbox.disconnectMessage}
          confirm={t.mailbox.disconnectConfirm}
          keep={t.mailbox.disconnectKeep}
          busy={busy === "mailbox"}
          onConfirm={() => void disconnect()}
          onClose={() => setAsk(null)}
        />
      )}
    </div>
  );
}
