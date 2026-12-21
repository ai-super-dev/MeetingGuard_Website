"use client";

/*
 * "Address and setup" (the app's SummaryConnectScreen): Connect Fathom first,
 * then the email way for other notetakers: the private address, the mailboxes
 * summaries arrive in, Gmail's confirmation codes, the forwarding steps, the
 * activity counters, and Disconnect (keep or delete the summaries).
 */

import { useEffect, useRef, useState } from "react";
import { Copy, ExternalLink, Inbox, Mail, Plus, RefreshCw, Share2, Trash2, X } from "lucide-react";
import { FATHOM_WEB_CONNECT } from "@/lib/agenda/config";
import { useNow } from "@/lib/agenda/hooks";
import {
  FATHOM_STARTED_KEY,
  PROVIDER_DAYS,
  SUMMARY_LIMITS,
  completeFathom,
  disconnectFathom,
  fathomReturnPage,
  loadFathomStatus,
  parseFathomReturn,
  refreshSummaryStatus,
  startFathom,
  summaryActions,
  syncFathom,
  useSummaries,
  type SummaryError,
  type SummaryStatus,
} from "@/lib/agenda/summaries";
import {
  SETUP_EXTRAS,
  SETUP_STEPS,
  SETUP_TABS,
  STATUS_POLL_MS,
  checkNewMailbox,
  connectErrorKey,
  connectView,
  defaultSetupTab,
  errorKey,
  gmailCards,
  gmailWaitActive,
  planMailboxSave,
  refreshAfterError,
  shouldPollStatus,
  showMicrosoftHint,
  startGmailWait,
  type GmailWait,
  type MailboxProblem,
  type SetupTab,
} from "@/lib/agenda/summariesModel";
import { useSt } from "@/lib/agenda/summariesI18n";
import { Button, IconButton, Segmented, Spinner, inputClass, useToast } from "../ui";
import { Banner, Card, CardTitle, Confirm, ErrorBlock, Muted, copyText, shareText, useSummaryFormat } from "./shared";

export function ConnectPanel({ onOpenInbox }: { onOpenInbox: () => void }) {
  const t = useSt();
  const sum = useSummaries();
  const status = sum.status;
  const view = connectView(status, sum.statusError);
  const [wait, setWait] = useState<GmailWait | null>(null);
  const [justDisconnected, setJustDisconnected] = useState(false);
  const [emailOpen, setEmailOpen] = useState<boolean | null>(null);

  useEffect(() => {
    refreshSummaryStatus().catch(() => {});
    loadFathomStatus().catch(() => {});
  }, []);

  // checks every few seconds while it waits for the first summary or a Gmail code (only while the tab is visible)
  const now = useNow();
  const polling = shouldPollStatus(status, gmailWaitActive(wait, status, now));
  useEffect(() => {
    if (!polling) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshSummaryStatus().catch(() => {});
    }, STATUS_POLL_MS);
    return () => window.clearInterval(id);
  }, [polling]);

  const fathom = sum.fathom;
  const fathomOffered = !!fathom?.available;
  const emailByDefault = !fathomOffered || (status?.gmailRequests.length ?? 0) > 0 || (!fathom?.connected && !!status?.address && !!status?.lastReceivedAt);
  const showEmail = emailOpen ?? emailByDefault;

  if (view === "loading") return <Spinner label={t("common.loading")} />;
  if (view === "unavailable")
    return (
      <Card className="text-center" data-summaries-unavailable>
        <p className="text-[1rem] font-semibold">{t("common.unavailable.title")}</p>
        <Muted className="mt-1">{t("common.unavailable.body")}</Muted>
      </Card>
    );
  if (view === "error" || !status) return <ErrorBlock error={sum.statusError} textKey={sum.statusError ? connectErrorKey(sum.statusError) : undefined} onRetry={() => refreshSummaryStatus().catch(() => {})} />;

  return (
    <div className="space-y-4" data-summaries-connect={view}>
      <FathomCard status={status} />

      {fathomOffered && (
        <Card data-email-setup>
          <CardTitle>{t("connect.email.title")}</CardTitle>
          <Muted>{t("connect.email.body")}</Muted>
          <Button className="mt-3" onClick={() => setEmailOpen(!showEmail)} aria-expanded={showEmail} data-email-toggle>
            <Mail className="h-4 w-4" aria-hidden />
            {t(showEmail ? "connect.email.hide" : "connect.email.show")}
          </Button>
        </Card>
      )}

      {showEmail &&
        (view === "not_ready" ? (
          <Card>
            <Muted>{t("connect.notReady")}</Muted>
          </Card>
        ) : view === "create" ? (
          <CreateCard justDisconnected={justDisconnected} onCreated={() => setJustDisconnected(false)} />
        ) : (
          <Connected status={status} polling={polling} onGmailWait={() => setWait(startGmailWait(status, Date.now()))} onDisconnected={() => setJustDisconnected(true)} />
        ))}

      <button type="button" onClick={onOpenInbox} className="surface flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left hover:border-white/20" data-open-inbox>
        <Inbox className="h-5 w-5 text-white/60" aria-hidden />
        <span className="flex-1 text-[0.92rem] font-medium">{t("connect.inboxRow")}</span>
        {status.inboxCount > 0 && <span className="text-[0.82rem] text-white/60">{t("row.waiting", { count: status.inboxCount })}</span>}
      </button>
    </div>
  );
}

/* ---------- Fathom ---------- */

function FathomCard({ status }: { status: SummaryStatus }) {
  const t = useSt();
  const toast = useToast();
  const f = useSummaryFormat();
  const sum = useSummaries();
  const fathom = sum.fathom;
  const [starting, setStarting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  // the way back from Fathom's sign-in (#fathom=...), only for a sign-in started in this browser tab (read once,
  // when the page opens); moveTo: the page of the language it started in, when the way back landed on the other one
  const [{ ret, moveTo }] = useState(() => {
    if (typeof window === "undefined") return { ret: null, moveTo: null };
    const parsed = parseFathomReturn(window.location.hash);
    if (!parsed) return { ret: null, moveTo: null };
    let startedOn: string | null = null;
    try {
      startedOn = sessionStorage.getItem(FATHOM_STARTED_KEY);
    } catch {}
    if (!startedOn) return { ret: null, moveTo: null };
    return { ret: parsed, moveTo: fathomReturnPage(startedOn, window.location.pathname) };
  });
  // an expired answer may come from a second arrival of an answer that already connected: read the status first
  const recheck = ret?.result === "error" && ret.reason === "expired";
  const [completing, setCompleting] = useState(ret?.result === "pending" || !!moveTo || recheck);

  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    if (moveTo) {
      // the same way back, on the page of the sign-in's language (finished there)
      window.location.replace(`${moveTo}${window.location.hash}`);
      return;
    }
    // the one-time code leaves the address (and the history) at once
    if (parseFathomReturn(window.location.hash)) window.history.replaceState(window.history.state, "", `${window.location.pathname}?setup=1`);
    try {
      sessionStorage.removeItem(FATHOM_STARTED_KEY);
    } catch {}
    if (!ret) return;
    const reason = (r: string | null) => t(`fathom.errors.${r ?? "server_error"}`);
    if (ret.result === "pending") {
      completeFathom(ret.completion)
        .then((r) => (r.result === "connected" ? toast(t("fathom.connected")) : toast(reason(r.reason), { tone: "error" })))
        .catch(() => toast(reason("server_error"), { tone: "error" }))
        .finally(() => {
          setCompleting(false);
          loadFathomStatus().catch(() => {});
          refreshSummaryStatus().catch(() => {});
        });
    } else if (ret.result === "connected") {
      toast(t("fathom.connected"));
      loadFathomStatus().catch(() => {});
    } else if (recheck) {
      loadFathomStatus()
        .then((s) => (s.connected ? toast(t("fathom.connected")) : toast(reason("expired"), { tone: "error" })))
        .catch(() => toast(reason("expired"), { tone: "error" }))
        .finally(() => setCompleting(false));
    } else if (ret.result === "error") toast(reason(ret.reason), { tone: "error" });
  }, [ret, moveTo, recheck, t, toast]);

  // a connected Fathom: ask it for recent recordings (best effort, at most once a minute)
  const connected = !!fathom?.connected;
  useEffect(() => {
    if (connected) syncFathom().catch(() => {});
  }, [connected]);

  if (completing)
    return (
      <Card data-fathom-card="completing">
        <Muted>{t("fathom.connecting")}</Muted>
      </Card>
    );
  if (!fathom?.available) return null;

  const start = async () => {
    setStarting(true);
    try {
      try {
        sessionStorage.setItem(FATHOM_STARTED_KEY, window.location.pathname);
      } catch {}
      const url = await startFathom();
      if (!url) throw new Error("no url");
      window.location.assign(url);
    } catch (e) {
      const err = e as SummaryError;
      toast(err?.reason === "not_allowed" ? t("fathom.errors.not_allowed") : err?.reason ? t(errorKey(err)) : t("fathom.errors.server_error"), { tone: "error" });
      setStarting(false);
    }
  };

  if (fathom.connected)
    return (
      <Card data-fathom-card="connected">
        <CardTitle>{t("fathom.connectedTitle")}</CardTitle>
        <Muted>{t("fathom.connectedBody")}</Muted>
        <ul className="mt-2 space-y-0.5 text-[0.82rem] text-white/55">
          {fathom.connectedAt && <li>{t("fathom.connectedSince", { time: f.when(fathom.connectedAt) })}</li>}
          <li>{fathom.lastEventAt ? t("fathom.lastSummary", { time: f.when(fathom.lastEventAt) }) : t("fathom.noSummaryYet")}</li>
        </ul>
        {status.address && <Muted className="mt-2">{t("fathom.forwardHint")}</Muted>}
        <Button variant="ghost" className="mt-3 -ml-3 text-accent-soft hover:text-accent" onClick={() => setConfirm(true)} data-fathom-disconnect>
          {t("fathom.disconnect")}
        </Button>
        {confirm && (
          <Confirm
            title={t("fathom.disconnectTitle")}
            body={t("fathom.disconnectBody")}
            confirm={t("fathom.disconnectConfirm")}
            cancel={t("fathom.cancel")}
            danger
            onClose={() => setConfirm(false)}
            onConfirm={async () => {
              try {
                const r = await disconnectFathom();
                toast(t("fathom.disconnected"));
                if (r.remoteRemoved === false) toast(t("fathom.remoteNotRemoved"));
                setConfirm(false);
              } catch (e) {
                toast(t(errorKey(e as SummaryError)), { tone: "error" });
              }
            }}
          />
        )}
      </Card>
    );

  return (
    <Card data-fathom-card="offer">
      <CardTitle extra={<span className="rounded-full bg-[#1fa37a]/15 px-2.5 py-0.5 text-[0.72rem] font-semibold text-[color:color-mix(in_srgb,#1fa37a_65%,var(--color-white))]">{t("fathom.recommended")}</span>}>
        {t("fathom.title")}
      </CardTitle>
      <Muted>{t("fathom.body")}</Muted>
      <Muted className="mt-1 text-white/45!">{t("fathom.note")}</Muted>
      {FATHOM_WEB_CONNECT ? (
        <Button variant="primary" className="mt-3" busy={starting} onClick={start} data-fathom-connect>
          {t("fathom.connect")}
        </Button>
      ) : (
        <Banner className="mt-3">
          <span data-fathom-web-pending>{t("fathom.webPending")}</span>
        </Banner>
      )}
    </Card>
  );
}

/* ---------- No address yet ---------- */

function CreateCard({ justDisconnected, onCreated }: { justDisconnected: boolean; onCreated: () => void }) {
  const t = useSt();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      await summaryActions.createAddress();
      toast(t("connect.created"));
      onCreated();
    } catch (e) {
      const err = e as SummaryError;
      toast(t(connectErrorKey(err)), { tone: "error" });
      if (refreshAfterError(err)) refreshSummaryStatus().catch(() => {});
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card data-create-address>
      {justDisconnected ? (
        <>
          <Banner>{t("connect.disconnect.disconnected", { providerDays: PROVIDER_DAYS })}</Banner>
          <Button variant="primary" className="mt-4" busy={busy} onClick={create} data-create>
            {t("connect.disconnect.reconnect")}
          </Button>
          <Muted className="mt-2 text-white/45!">{t("connect.disconnect.reconnectHint")}</Muted>
        </>
      ) : (
        <>
          <Muted>{t("connect.intro")}</Muted>
          <Button variant="primary" className="mt-4" busy={busy} onClick={create} data-create>
            {t("connect.create")}
          </Button>
          <Muted className="mt-2 text-white/45!">{t("connect.createHint")}</Muted>
        </>
      )}
    </Card>
  );
}

/* ---------- Address in use ---------- */

function Connected({ status, polling, onGmailWait, onDisconnected }: { status: SummaryStatus; polling: boolean; onGmailWait: () => void; onDisconnected: () => void }) {
  const t = useSt();
  const address = status.address ?? "";
  const now = useNow();
  const [tab, setTab] = useState<SetupTab>(() => defaultSetupTab(status.mailboxes));
  const adminRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <GmailCodes status={status} />
      <AddressCard status={status} />
      <MailboxesCard status={status} />
      <NotetakersCard status={status} />
      <Card data-setup-steps>
        <CardTitle>{t("connect.setup.title")}</CardTitle>
        <Segmented label={t("connect.setup.title")} value={tab} onChange={setTab} options={SETUP_TABS.map((k) => ({ value: k, label: t(`connect.setup.tabs.${k}`) }))} />
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-[0.86rem] leading-relaxed text-white/80" data-setup-tab={tab}>
          {Array.from({ length: SETUP_STEPS[tab] }, (_, i) => (
            <li key={i}>{t(`connect.setup.${tab}.steps.step${i + 1}`)}</li>
          ))}
        </ol>
        {SETUP_EXTRAS[tab].links.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {SETUP_EXTRAS[tab].links.map((l) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => l.waitsForGmailCode && onGmailWait()}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 px-4 text-[0.84rem] font-medium hover:border-white/30"
              >
                {t(l.labelKey)}
                <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden />
              </a>
            ))}
          </div>
        )}
        {SETUP_EXTRAS[tab].noteKey && <Muted className="mt-3">{t(SETUP_EXTRAS[tab].noteKey as string)}</Muted>}
        {SETUP_EXTRAS[tab].adminKey && (
          <div ref={adminRef}>
            <AdminSteps textKey={SETUP_EXTRAS[tab].adminKey as string} mailbox={status.mailboxes[0] ?? null} address={address} />
          </div>
        )}
      </Card>
      {showMicrosoftHint(status, now) && (
        <Card data-microsoft-hint>
          <CardTitle>{t("connect.microsoftHint.title")}</CardTitle>
          <Muted>{t("connect.microsoftHint.body")}</Muted>
          <Button
            className="mt-3"
            onClick={() => {
              setTab("outlook");
              requestAnimationFrame(() => adminRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
            }}
          >
            {t("connect.microsoftHint.action")}
          </Button>
        </Card>
      )}
      <ActivityCard status={status} polling={polling} />
      <DisconnectCard onDisconnected={onDisconnected} />
    </>
  );
}

function GmailCodes({ status }: { status: SummaryStatus }) {
  const t = useSt();
  const toast = useToast();
  const f = useSummaryFormat();
  const [busy, setBusy] = useState<string | null>(null);
  const cards = gmailCards(status);
  if (cards.length === 0) return null;
  const dismiss = async (gmailAddress: string, key: string) => {
    setBusy(key);
    try {
      await summaryActions.dismissGmail(gmailAddress);
    } catch (e) {
      toast(t(errorKey(e as SummaryError)), { tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      {cards.map(({ request: r, prominent, key }) =>
        prominent ? (
          <Card key={key} className="border-warm/40!" data-gmail-code>
            <CardTitle>{t("connect.gmail.title")}</CardTitle>
            <Muted>{t("connect.gmail.body", { address: r.gmailAddress })}</Muted>
            <p className="mt-3 font-mono text-[1.4rem] font-semibold tracking-wider" data-gmail-code-value>
              {t("connect.gmail.code", { code: r.code })}
            </p>
            <p className="mt-1 text-[0.76rem] text-white/45">{t("connect.gmail.received", { time: f.when(r.receivedAt) })}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="primary" onClick={async () => toast((await copyText(r.code)) ? t("connect.gmail.copied") : t("common.copyFailed"), { tone: "ok" })}>
                <Copy className="h-4 w-4" aria-hidden />
                {t("connect.gmail.copy")}
              </Button>
              <a href={SETUP_EXTRAS.gmail.links[0].url} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/12 px-4 text-[0.88rem] font-medium text-white/85 hover:border-white/25">
                {t("connect.gmail.open")}
                <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden />
              </a>
              <Button variant="ghost" busy={busy === key} onClick={() => dismiss(r.gmailAddress, key)}>
                {t("connect.gmail.dismiss")}
              </Button>
            </div>
          </Card>
        ) : (
          <Card key={key} data-gmail-other>
            <CardTitle>{t("connect.gmail.otherTitle")}</CardTitle>
            <Muted>{t("connect.gmail.otherBody", { address: r.gmailAddress })}</Muted>
            <Button variant="ghost" className="mt-2 -ml-3" busy={busy === key} onClick={() => dismiss(r.gmailAddress, key)}>
              {t("connect.gmail.ignore")}
            </Button>
          </Card>
        ),
      )}
    </>
  );
}

function AddressCard({ status }: { status: SummaryStatus }) {
  const t = useSt();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const address = status.address ?? "";
  return (
    <Card data-address-card>
      <CardTitle>{t("connect.address.title")}</CardTitle>
      <p className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5 font-mono text-[0.9rem] break-all select-all" data-private-address>
        {address}
      </p>
      <Muted className="mt-2">{t("connect.address.hint")}</Muted>
      {status.refusedToday?.capped && <Banner tone="warn" className="mt-3">{t("connect.address.capped")}</Banner>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="primary" onClick={async () => toast((await copyText(address)) ? t("connect.address.copied") : t("common.copyFailed"))} data-copy-address>
          <Copy className="h-4 w-4" aria-hidden />
          {t("connect.address.copy")}
        </Button>
        <Button
          onClick={async () => {
            const r = await shareText(t("connect.address.shareMessage", { address }));
            if (r === "copied") toast(t("common.shareCopied"));
            else if (r === "failed") toast(t("common.copyFailed"), { tone: "error" });
          }}
        >
          <Share2 className="h-4 w-4" aria-hidden />
          {t("connect.address.share")}
        </Button>
        <Button variant="ghost" onClick={() => setConfirm(true)} data-regenerate>
          <RefreshCw className="h-4 w-4" aria-hidden />
          {t("connect.address.regenerate")}
        </Button>
      </div>
      {confirm && (
        <Confirm
          title={t("connect.address.regenerateTitle")}
          body={t("connect.address.regenerateBody")}
          confirm={t("connect.address.regenerateConfirm")}
          danger
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            try {
              await summaryActions.regenerateAddress();
              toast(t("connect.address.regenerated"));
              setConfirm(false);
            } catch (e) {
              toast(t(connectErrorKey(e as SummaryError)), { tone: "error" });
            }
          }}
        />
      )}
    </Card>
  );
}

function MailboxesCard({ status }: { status: SummaryStatus }) {
  const t = useSt();
  const toast = useToast();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [pending, setPending] = useState("");
  const [problem, setProblem] = useState<MailboxProblem | null>(null);
  const [saving, setSaving] = useState(false);
  const list = draft ?? status.mailboxes;
  const plan = planMailboxSave(status.mailboxes, draft, pending, status.address);
  const dirty = plan.kind !== "unchanged";

  const add = () => {
    const check = checkNewMailbox(pending, list, status.address);
    if (!check.ok) return setProblem(check.problem);
    setDraft([...list, check.mailbox]);
    setPending("");
    setProblem(null);
  };
  const save = async () => {
    if (plan.kind === "unchanged") return setDraft(null);
    if (plan.kind === "problem") return setProblem(plan.problem);
    setSaving(true);
    try {
      await summaryActions.setMailboxes(plan.mailboxes);
      setDraft(null);
      setPending("");
      setProblem(null);
      toast(t("connect.mailboxes.saved"));
    } catch (e) {
      toast(t(errorKey(e as SummaryError)), { tone: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card data-mailboxes>
      <CardTitle>{t("connect.mailboxes.title")}</CardTitle>
      <Muted>{t("connect.mailboxes.hint")}</Muted>
      {list.length === 0 ? (
        <p className="mt-3 text-[0.84rem] text-white/50">{t("connect.mailboxes.empty")}</p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {list.map((m) => (
            <li key={m} className="flex items-center gap-2 rounded-lg border border-white/[0.08] py-1 pr-1 pl-3" data-mailbox={m}>
              <span className="min-w-0 flex-1 truncate text-[0.88rem]">{m}</span>
              <IconButton
                label={t("connect.mailboxes.remove", { address: m })}
                onClick={() => {
                  setDraft(list.filter((x) => x !== m));
                  setProblem(null);
                }}
              >
                <X className="h-4 w-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      {list.length < SUMMARY_LIMITS.maxMailboxes ? (
        <form
          noValidate
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            type="email"
            value={pending}
            onChange={(e) => {
              setPending(e.target.value);
              setProblem(null);
            }}
            placeholder={t("connect.mailboxes.placeholder")}
            aria-label={t("connect.mailboxes.label")}
            aria-invalid={problem ? true : undefined}
            autoComplete="email"
            className={inputClass}
            data-mailbox-input
          />
          <Button type="submit" disabled={pending.trim() === ""} className="shrink-0" data-mailbox-add>
            <Plus className="h-4 w-4" aria-hidden />
            {t("connect.mailboxes.add")}
          </Button>
        </form>
      ) : null}
      {problem && (
        <p role="alert" className="mt-2 text-[0.8rem] text-accent-soft" data-mailbox-problem={problem}>
          {t(`connect.mailboxes.${problem}`, { max: SUMMARY_LIMITS.maxMailboxes })}
        </p>
      )}
      {dirty && !problem && <p className="mt-2 text-[0.8rem] text-warm">{t("connect.mailboxes.unsaved")}</p>}
      <Button variant="primary" className="mt-3" disabled={!dirty} busy={saving} onClick={save} data-mailbox-save>
        {t("connect.mailboxes.save")}
      </Button>
    </Card>
  );
}

function NotetakersCard({ status }: { status: SummaryStatus }) {
  const t = useSt();
  const toast = useToast();
  return (
    <Card data-notetakers>
      <CardTitle>{t("connect.notetakers.title")}</CardTitle>
      <Muted>{t("connect.notetakers.hint")}</Muted>
      {status.notetakers.length === 0 ? (
        <p className="mt-3 text-[0.84rem] text-white/50">{t("connect.notetakers.none")}</p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {status.notetakers.map((n) => (
            <li key={n.sender} className="flex items-center gap-2 rounded-lg border border-white/[0.08] py-1 pr-1 pl-3">
              <span className="min-w-0 flex-1 text-[0.86rem] break-all">{t("connect.notetakers.item", { name: n.name, sender: n.sender })}</span>
              <Button variant="ghost" className="h-9 shrink-0" onClick={async () => toast((await copyText(n.sender)) ? t("connect.notetakers.copied") : t("common.copyFailed"))}>
                <Copy className="h-4 w-4" aria-hidden />
                {t("connect.notetakers.copy")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Muted className="mt-3">{t("connect.notetakers.other")}</Muted>
    </Card>
  );
}

function AdminSteps({ textKey, mailbox, address }: { textKey: string; mailbox: string | null; address: string }) {
  const t = useSt();
  const toast = useToast();
  const text = t(textKey, { mailbox: mailbox ?? t("connect.setup.admin.mailboxFallback"), address });
  return (
    <div className="mt-4 rounded-xl border border-white/[0.08] p-3.5" data-admin-steps>
      <p className="text-[0.88rem] font-semibold">{t("connect.setup.admin.title")}</p>
      <p className="mt-0.5 text-[0.8rem] text-white/55">{t("connect.setup.admin.hint")}</p>
      <p className="mt-2 text-[0.8rem] leading-relaxed whitespace-pre-line text-white/70">{text}</p>
      <Button
        className="mt-3"
        onClick={async () => {
          const r = await shareText(text);
          if (r === "copied") toast(t("common.shareCopied"));
          else if (r === "failed") toast(t("common.copyFailed"), { tone: "error" });
        }}
      >
        <Share2 className="h-4 w-4" aria-hidden />
        {t("connect.setup.admin.share")}
      </Button>
    </div>
  );
}

function ActivityCard({ status, polling }: { status: SummaryStatus; polling: boolean }) {
  const t = useSt();
  const f = useSummaryFormat();
  const today = new Date().toISOString().slice(0, 10);
  const refused = status.refusedToday && status.refusedToday.day === today ? status.refusedToday.count : 0;
  return (
    <Card data-activity>
      <CardTitle>{t("connect.activity.title")}</CardTitle>
      <ul className="space-y-1 text-[0.86rem] text-white/75">
        <li data-activity-last>{status.lastReceivedAt ? t("connect.activity.lastReceived", { time: f.when(status.lastReceivedAt) }) : t(polling ? "connect.activity.waiting" : "connect.activity.nothingYet")}</li>
        {status.lastRefused && <li>{t("connect.activity.lastRefused", { time: f.when(status.lastRefused.at), reason: { key: `common.refusedReason.${status.lastRefused.reason}.title` } })}</li>}
        {refused > 0 && <li>{t("connect.activity.refusedToday", { count: refused })}</li>}
      </ul>
    </Card>
  );
}

function DisconnectCard({ onDisconnected }: { onDisconnected: () => void }) {
  const t = useSt();
  const toast = useToast();
  const [step, setStep] = useState<null | "choose" | "delete">(null);
  const [busy, setBusy] = useState(false);
  const run = async (deleteSummaries: boolean) => {
    setBusy(true);
    try {
      await summaryActions.disconnect(deleteSummaries);
      toast(t(deleteSummaries ? "connect.disconnect.doneDeleted" : "connect.disconnect.doneKept"));
      setStep(null);
      onDisconnected();
    } catch (e) {
      toast(t(errorKey(e as SummaryError)), { tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="px-1">
      <Button variant="ghost" className="-ml-3 text-accent-soft hover:text-accent" onClick={() => setStep("choose")} data-disconnect>
        <Trash2 className="h-4 w-4" aria-hidden />
        {t("connect.disconnect.action")}
      </Button>
      {step === "choose" && (
        <Confirm title={t("connect.disconnect.title")} confirm={t("connect.disconnect.keep")} cancel={t("connect.disconnect.cancel")} onClose={() => setStep(null)} onConfirm={() => run(false)}>
          <p className="text-[0.88rem] leading-relaxed text-white/75">{t("connect.disconnect.body")}</p>
          <p className="mt-2 text-[0.84rem] text-white/55">{t("connect.disconnect.tasksStay")}</p>
          <Button variant="danger" className="mt-4" disabled={busy} onClick={() => setStep("delete")} data-disconnect-delete>
            {t("connect.disconnect.delete")}
          </Button>
        </Confirm>
      )}
      {step === "delete" && (
        <Confirm
          title={t("connect.disconnect.deleteTitle")}
          body={t("connect.disconnect.deleteBody", { providerDays: PROVIDER_DAYS })}
          confirm={t("connect.disconnect.deleteConfirm")}
          cancel={t("connect.disconnect.cancel")}
          danger
          onClose={() => setStep(null)}
          onConfirm={() => run(true)}
        />
      )}
    </div>
  );
}
