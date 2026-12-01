"use client";

import { useCallback, useEffect, useState } from "react";
import { Bot } from "lucide-react";
import { AgendaFrame } from "@/components/agenda/Frame";
import { AskPanel } from "@/components/agenda/assistant/AskPanel";
import { Consent } from "@/components/agenda/assistant/Consent";
import { MatterDetail } from "@/components/agenda/assistant/MatterDetail";
import { MatterList, type ListFilter } from "@/components/agenda/assistant/MatterList";
import { NewMatter } from "@/components/agenda/assistant/NewMatter";
import { Note, Panel, onConsentRequired, useErrorText } from "@/components/agenda/assistant/shared";
import { Button, Spinner, useToast } from "@/components/agenda/ui";
import { useAs } from "@/lib/agenda/assistantI18n";
import { useA } from "@/lib/agenda/i18n";
import { assistantShown, CONSENT_VERSION, isRunning, matters, useMatterList, type AssistantSettings } from "@/lib/agenda/matters";
import { displayZone, useAgenda } from "@/lib/agenda/store";
import { useLang } from "@/lib/language";

/*
 * The AI executive assistant on the web agenda (A6). Shown only in builds with
 * NEXT_PUBLIC_MATTERS_ENABLED; the server decides who may use it.
 *
 * - Before first use, the consent (as in the app; it counts for both).
 * - The matters (running, waiting for the owner, ended) beside the open one on
 *   a computer, one after the other on a phone. The open matter is in the
 *   address (?m=...), so a link or the back button works.
 * - Handing over a new matter by typing, and asking the assistant.
 * Voice, briefings, notifications and the settings stay in the app for now.
 */

export function AssistantPage() {
  const a = useA();
  return (
    <AgendaFrame title={a.nav.assistant}>
      <Assistant />
    </AgendaFrame>
  );
}

type View = { kind: "home" } | { kind: "new"; text: string } | { kind: "matter"; id: string };

const MATTER_ID = /^[A-Za-z0-9]{1,64}$/;

function viewFromUrl(): View {
  const id = new URLSearchParams(window.location.search).get("m");
  return id && MATTER_ID.test(id) ? { kind: "matter", id } : { kind: "home" };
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

  const go = (next: View) => {
    setView(next);
    const url = new URL(window.location.href);
    if (next.kind === "matter") url.searchParams.set("m", next.id);
    else url.searchParams.delete("m");
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    window.scrollTo({ top: 0 });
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

  const consent = settings.value.consent;
  if (needConsent || !consent || consent.version < Math.max(settings.value.consentVersion, CONSENT_VERSION)) {
    return <Consent busy={agreeing} onAgree={() => void agree()} />;
  }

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
          {needYou > 0 && <span className="rounded-full bg-warm/12 px-2.5 py-1 text-[0.76rem] font-semibold whitespace-nowrap text-warm">{t.home.needYou(needYou)}</span>}
        </div>
      </Panel>
      {running.length > 0 && (
        <Panel title={t.home.askTitle}>
          <p className="-mt-1 mb-3 text-[0.84rem] text-white/55">{t.home.askHint}</p>
          <AskPanel lang={lang} zone={zone} onChanged={() => undefined} onNewMatter={(text) => go({ kind: "new", text })} />
        </Panel>
      )}
      <p className="hidden px-1 text-[0.86rem] text-white/50 lg:block">{t.home.pick}</p>
    </div>
  );

  const detail =
    view.kind === "new" ? (
      <NewMatter key={`new-${view.text}`} lang={lang} zone={zone} initialText={view.text} onOpen={(id) => go({ kind: "matter", id })} onClose={() => go({ kind: "home" })} />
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
