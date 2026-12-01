"use client";

import { useCallback, useEffect, useState } from "react";
import { Bot, Settings as SettingsIcon } from "lucide-react";
import { AgendaFrame } from "@/components/agenda/Frame";
import { AskPanel } from "@/components/agenda/assistant/AskPanel";
import { Consent } from "@/components/agenda/assistant/Consent";
import { MatterDetail } from "@/components/agenda/assistant/MatterDetail";
import { MatterList, type ListFilter } from "@/components/agenda/assistant/MatterList";
import { NewMatter } from "@/components/agenda/assistant/NewMatter";
import { SettingsView } from "@/components/agenda/assistant/Settings";
import { UsageMeter } from "@/components/agenda/assistant/Usage";
import { WatchPanel } from "@/components/agenda/assistant/Watch";
import { Note, Panel, onConsentRequired, useErrorText } from "@/components/agenda/assistant/shared";
import { Button, Spinner, useToast } from "@/components/agenda/ui";
import { useAs } from "@/lib/agenda/assistantI18n";
import { useA } from "@/lib/agenda/i18n";
import {
  assistantShown,
  CONSENT_VERSION,
  isRunning,
  MatterError,
  matters,
  useMatterList,
  type AssistantSettings,
  type MatterDraft,
  type MatterUsageMeter,
  type WatchItem,
  type WatchList,
} from "@/lib/agenda/matters";
import { displayZone, useAgenda } from "@/lib/agenda/store";
import { useLang } from "@/lib/language";

/*
 * The AI executive assistant on the web agenda (A6, A7). Shown only in builds
 * with NEXT_PUBLIC_MATTERS_ENABLED; the server decides who may use it.
 *
 * - Before first use, the consent (as in the app; it counts for both).
 * - The matters (running, waiting for the owner, ended) beside the open one on
 *   a computer, one after the other on a phone. The open matter is in the
 *   address (?m=...), so a link or the back button works.
 * - Handing over a new matter by typing, and asking the assistant.
 * - A7: the assistant's settings (?v=settings), the usage meter, and "Watch a
 *   thread" (emails forwarded from the owner's mailbox, answered as a new matter).
 * Voice, briefings, notifications and connecting a mailbox stay in the app.
 */

export function AssistantPage() {
  const a = useA();
  return (
    <AgendaFrame title={a.nav.assistant}>
      <Assistant />
    </AgendaFrame>
  );
}

type View = { kind: "home" } | { kind: "new"; text: string; draft?: MatterDraft; key?: string } | { kind: "matter"; id: string } | { kind: "settings" };

const MATTER_ID = /^[A-Za-z0-9]{1,64}$/;

function viewFromUrl(): View {
  const query = new URLSearchParams(window.location.search);
  const id = query.get("m");
  if (id && MATTER_ID.test(id)) return { kind: "matter", id };
  return query.get("v") === "settings" ? { kind: "settings" } : { kind: "home" };
}

function Assistant() {
  const t = useAs();
  const s = useAgenda();
  const lang = useLang();
  const zone = displayZone(s);
  const uid = s.user?.uid || undefined;
  const toast = useToast();
  const errorText = useErrorText();

  const [settings, setSettings] = useState<{ state: "loading" } | { state: "ready"; value: AssistantSettings } | { state: "error"; text: string }>({ state: "loading" });
  const [needConsent, setNeedConsent] = useState(false);
  const [agreeing, setAgreeing] = useState(false);
  const [view, setView] = useState<View>({ kind: "home" });
  const [filter, setFilter] = useState<ListFilter>("running");
  const list = useMatterList(uid);
  const [usage, setUsage] = useState<MatterUsageMeter | null>(null);
  const [watch, setWatch] = useState<WatchList | null>(null);
  const [watchBusy, setWatchBusy] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const value = await matters.settings();
      setSettings({ state: "ready", value });
    } catch (error) {
      setSettings({ state: "error", text: errorText(error) });
    }
  }, [errorText]);

  useEffect(() => {
    if (!uid || !assistantShown()) return;
    const start = () => void loadSettings();
    start();
  }, [uid, loadSettings]);

  useEffect(() => onConsentRequired(() => setNeedConsent(true)), []);

  // the open matter lives in the address: read it once, and again on back and forward
  useEffect(() => {
    const sync = () => setView(viewFromUrl());
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const consented =
    settings.state === "ready" && !needConsent && !!settings.value.consent && settings.value.consent.version >= Math.max(settings.value.consentVersion, CONSENT_VERSION);

  // the meter and the watched emails, read again each time the home shows (a
  // matter may have started or a forward arrived meanwhile); a failed read
  // leaves them out, they are conveniences
  const onHome = view.kind === "home";
  useEffect(() => {
    if (!uid || !consented || !onHome) return;
    let gone = false;
    matters.usage().then(
      (u) => !gone && setUsage(u),
      () => undefined,
    );
    matters.watchList().then(
      (w) => !gone && setWatch(w),
      () => undefined,
    );
    return () => {
      gone = true;
    };
  }, [uid, consented, onHome]);

  const go = (next: View) => {
    setView(next);
    const url = new URL(window.location.href);
    if (next.kind === "matter") url.searchParams.set("m", next.id);
    else url.searchParams.delete("m");
    if (next.kind === "settings") url.searchParams.set("v", "settings");
    else url.searchParams.delete("v");
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    window.scrollTo({ top: 0 });
  };

  // a watched email: its reply drafted as a new matter (one model call; asked again, the same draft)
  const openWatch = async (item: WatchItem) => {
    setWatchBusy(item.id);
    try {
      const result = await matters.watchDraft(item.id, lang, zone);
      setWatch(result.list);
      if (result.draft) go({ kind: "new", text: "", draft: result.draft, key: item.id });
    } catch (error) {
      if (error instanceof MatterError && error.reason === "not_found") {
        toast(t.watch.gone, { tone: "error" });
        matters.watchList().then(setWatch, () => undefined);
      } else {
        toast(errorText(error), { tone: "error" });
      }
    } finally {
      setWatchBusy(null);
    }
  };

  const dismissWatch = async (item: WatchItem) => {
    setWatchBusy(item.id);
    try {
      setWatch(await matters.watchDismiss(item.id));
      toast(t.watch.removed);
    } catch (error) {
      toast(errorText(error), { tone: "error" });
    } finally {
      setWatchBusy(null);
    }
  };

  const agree = async () => {
    setAgreeing(true);
    try {
      await matters.giveConsent(zone);
      setNeedConsent(false);
      await loadSettings();
    } catch (error) {
      toast(errorText(error), { tone: "error" });
    } finally {
      setAgreeing(false);
    }
  };

  if (!assistantShown()) return <Note className="mx-auto max-w-[640px]">{t.notHere}</Note>;
  if (!uid || settings.state === "loading") return <Spinner label={t.title} />;
  if (settings.state === "error") {
    return (
      <div className="mx-auto max-w-[640px] space-y-3">
        <Note tone="warning">{settings.text}</Note>
        <Button onClick={() => void loadSettings()}>{t.retry}</Button>
      </div>
    );
  }

  if (!consented) return <Consent busy={agreeing} onAgree={() => void agree()} />;
  const assistantSettings = settings.value;

  if (list.state === "loading") return <Spinner label={t.title} />;
  if (list.state === "error") {
    return (
      <div className="mx-auto max-w-[640px] space-y-3">
        <Note tone="warning">{t.loadFailed}</Note>
        <Button onClick={() => window.location.reload()}>{t.retry}</Button>
      </div>
    );
  }

  const items = list.value;
  const running = items.filter((m) => isRunning(m.status));
  const needYou = running.reduce((sum, m) => sum + m.pendingApprovals, 0);
  const selected = view.kind === "matter" ? view.id : null;
  const item = selected ? (items.find((m) => m.id === selected) ?? null) : null;

  const home = (
    <div className="space-y-4">
      <Panel>
        <div className="flex items-center gap-3.5">
          <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(135deg,#4f8df9,#2563eb)] text-[#fff] shadow-[0_8px_24px_rgba(37,99,235,0.28)]">
            <Bot className="h-[22px] w-[22px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.1rem] font-semibold">{t.home.title}</h2>
            <p className="text-[0.86rem] text-white/60">{running.length ? t.home.running(running.length) : t.home.none}</p>
          </div>
          {needYou > 0 && <span className="rounded-full bg-warm/12 px-2.5 py-1 text-[0.76rem] font-semibold whitespace-nowrap text-warm max-sm:hidden">{t.home.needYou(needYou)}</span>}
          <Button onClick={() => go({ kind: "settings" })} title={t.settings.open} className="h-9 shrink-0 px-3">
            <SettingsIcon className="h-4 w-4" aria-hidden />
            <span className="max-sm:sr-only">{t.settings.open}</span>
          </Button>
        </div>
        {needYou > 0 && <p className="mt-3 inline-block rounded-full bg-warm/12 px-2.5 py-1 text-[0.76rem] font-semibold text-warm sm:hidden">{t.home.needYou(needYou)}</p>}
        {usage && (
          <div className="mt-4 border-t border-white/[0.06] pt-3.5">
            <p className="mb-2.5 text-[0.76rem] font-medium tracking-wide text-white/45 uppercase">{t.usage.title}</p>
            <UsageMeter usage={usage} lang={lang} compact />
          </div>
        )}
      </Panel>
      {running.length > 0 && (
        <Panel title={t.home.askTitle}>
          <p className="-mt-1 mb-3 text-[0.84rem] text-white/55">{t.home.askHint}</p>
          <AskPanel lang={lang} zone={zone} onChanged={() => undefined} onNewMatter={(text) => go({ kind: "new", text })} />
        </Panel>
      )}
      {watch && (watch.available || watch.items.length > 0) && (
        <WatchPanel watch={watch} lang={lang} zone={zone} busy={watchBusy} onOpen={(item) => void openWatch(item)} onDismiss={dismissWatch} />
      )}
      <p className="hidden px-1 text-[0.86rem] text-white/50 lg:block">{t.home.pick}</p>
    </div>
  );

  const detail =
    view.kind === "new" ? (
      <NewMatter
        key={view.key ? `watch-${view.key}` : `new-${view.text}`}
        lang={lang}
        zone={zone}
        initialText={view.text}
        initialDraft={view.draft ?? null}
        onOpen={(id) => go({ kind: "matter", id })}
        onClose={() => go({ kind: "home" })}
      />
    ) : view.kind === "settings" ? (
      <SettingsView
        settings={assistantSettings}
        lang={lang}
        zone={zone}
        onBack={() => go({ kind: "home" })}
        onSaved={(next) => setSettings({ state: "ready", value: next })}
      />
    ) : view.kind === "matter" && uid ? (
      <MatterDetail key={view.id} uid={uid} matterId={view.id} item={item} lang={lang} zone={zone} onBack={() => go({ kind: "home" })} />
    ) : (
      home
    );

  return (
    // as on Tasks and Profile: the full width up to 1180px, then centred at about 84%
    <div className="mx-auto grid w-full max-w-[max(1180px,84%)] items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]">
      {/* on a phone the list shows only on the assistant's home */}
      <div className={`lg:sticky lg:top-24 ${view.kind === "home" ? "" : "max-lg:hidden"}`}>
        <MatterList items={items} filter={filter} onFilter={setFilter} selected={selected} onSelect={(id) => go({ kind: "matter", id })} onNew={() => go({ kind: "new", text: "" })} lang={lang} zone={zone} />
      </div>
      <div className={`min-w-0 ${view.kind === "home" ? "max-lg:order-first" : ""}`}>{detail}</div>
    </div>
  );
}
