"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Check, ListChecks, RefreshCw } from "lucide-react";
import { serverSync, heldParts, peekStart, rememberStart, takeStart, SyncError, type Part, type PartState, type Provider, type ProviderStatus, type SyncStatus, type TaskList } from "@/lib/agenda/serverSync";
import { displayZone, updatePreferences, useAgenda } from "@/lib/agenda/store";
import { useSyncT, type SyncDict } from "@/lib/agenda/syncI18n";
import { LOCALE } from "@/lib/agenda/time";
import { clearReturn, COMPLETION, readReturn, returnToHere } from "@/lib/agenda/webReturn";
import { useLang } from "@/lib/language";
import { Button, Dialog, useToast } from "./ui";

/*
 * "Sync from every device" on the Profile page (W4, the web screens of W6 and
 * W7), as the app's ServerSyncCard with its Google Tasks and To Do lists:
 * connect Google (Calendar, Tasks) and Microsoft (Outlook, To Do) once, and
 * the server keeps them in sync from every device. Shown only where the server
 * offers it (op status answers available, the pilot); the Microsoft card only
 * once Microsoft is synced by the server, as in the app. Elsewhere the Profile
 * keeps its rows that say what is turned on in the app.
 *
 * The sign-in leaves the site and comes back to this page with "#sync=..."
 * (webReturn.ts); "pending" is finished here with its one-time code. Where the
 * server cannot send the browser back (not the live site or staging), nothing
 * is offered: there would be no page to come back to.
 */

const TONES: Record<PartState | "needsList", string> = {
  active: "bg-[#1fa37a]/12 text-[#1fa37a]",
  adopting: "bg-white/[0.08] text-white/75",
  reconnect: "bg-warm/12 text-warm",
  needsList: "bg-warm/12 text-warm",
  off: "bg-white/[0.06] text-white/55",
};

function Pill({ tone, children }: { tone: keyof typeof TONES; children: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] leading-tight font-medium ${TONES[tone]}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}

/** The words for which parts: one of them, or both. */
const which = (parts: readonly Part[]): "calendar" | "tasks" | "both" => (parts.length > 1 ? "both" : parts[0] === "tasks" ? "tasks" : "calendar");

/** The text of a failed sign-in or call. */
function reasonText(t: SyncDict, reason: string | null, provider: Provider | null): string {
  if (reason === "expired") return t.reasons.expired;
  if (reason === "not_allowed") return t.reasons.not_allowed;
  if (reason === "rate_limited") return t.reasons.rate_limited;
  if (reason === "scope_declined" && provider) return t.reasons.scope_declined[provider];
  return provider ? t.reasons.generic[provider] : t.reasons.any;
}

type Result = { title: string; body: string; ok: boolean };

export function ServerSync() {
  const t = useSyncT();
  const lang = useLang();
  const s = useAgenda();
  const toast = useToast();
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // the page a sign-in comes back to, and what it came back with (read once, when the page opens)
  const [returned] = useState(() => readReturn("sync"));
  // a sign-in that came back refused says why at once; a pending one is finished below
  const [result, setResult] = useState<Result | null>(() =>
    returned?.get("sync") === "error" ? { title: t.failedTitle, body: reasonText(t, returned.get("reason"), peekStart()?.provider ?? null), ok: false } : null,
  );
  const [stopping, setStopping] = useState<Provider | null>(null);
  const [choosing, setChoosing] = useState<Provider | null>(null);
  const [backHere] = useState(() => returnToHere());

  const fail = useCallback((error: unknown, provider: Provider | null) => toast(reasonText(t, error instanceof SyncError ? error.reason : null, provider), { tone: "error" }), [t, toast]);

  useEffect(() => {
    let gone = false;
    const read = () =>
      serverSync.status().then(
        (next) => !gone && setStatus(next),
        // a failed read leaves the card out, as a failed read of the mailbox does
        () => undefined,
      );
    const back = returned;
    if (!back) {
      void read();
      return () => {
        gone = true;
      };
    }
    clearReturn();
    const started = takeStart();
    const code = back.get("completion") ?? "";
    const tail = back.get("sync");
    if (tail === "pending" && COMPLETION.sync.test(code)) {
      serverSync.complete(code).then(
        ({ status: next, completed }) => {
          if (gone) return;
          setStatus(next);
          if (completed.result === "connected") {
            const provider = started?.provider ?? null;
            const body = completed.reason === "scope_declined" && provider ? t.partDeclined[provider] : provider && started ? t.connected[provider][which(started.parts)] : t.connectedAny;
            setResult({ title: t.connectedTitle, body, ok: true });
          } else {
            setResult({ title: t.failedTitle, body: reasonText(t, completed.reason, started?.provider ?? null), ok: false });
          }
        },
        (error) => {
          if (gone) return;
          setResult({ title: t.failedTitle, body: reasonText(t, error instanceof SyncError ? error.reason : null, started?.provider ?? null), ok: false });
          void read();
        },
      );
    } else {
      // refused (said above) or cancelled on the provider's screen (nothing changed, nothing to say)
      void read();
    }
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, with what the sign-in came back with
  }, []);

  if (!status?.available || !backHere) return null;

  const start = async (provider: Provider, parts: readonly Part[]) => {
    setBusy(`start:${provider}`);
    try {
      const url = await serverSync.start(provider, parts, backHere);
      rememberStart(provider, parts);
      // the page leaves for the provider and stays busy until it does
      window.location.assign(url);
      return;
    } catch (error) {
      fail(error, provider);
    }
    setBusy(null);
  };

  const stop = async (provider: Provider) => {
    const p = provider === "google" ? status.google : status.microsoft;
    if (!p) return;
    setBusy(`stop:${provider}`);
    try {
      setStatus(await serverSync.disconnect(provider, heldParts(p)));
      setStopping(null);
      toast(t.stopped);
    } catch (error) {
      fail(error, provider);
    } finally {
      setBusy(null);
    }
  };

  const setInvitations = async (from: "google" | "outlook") => {
    setBusy("invitations");
    try {
      setStatus(await serverSync.invitations(from));
      toast(t.invitations.saved);
    } catch (error) {
      fail(error, null);
    } finally {
      setBusy(null);
    }
  };

  const microsoft = status.microsoft?.synced ? status.microsoft : null;
  const onServer = (p: ProviderStatus | null) => !!p && (p.calendar === "active" || p.calendar === "adopting");
  const bothCalendars = onServer(status.google) && onServer(microsoft);
  const zone = displayZone(s);
  const when = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const hourCycle = s.prefs.use24HourClock === null ? undefined : s.prefs.use24HourClock ? "h23" : "h12";
    return new Intl.DateTimeFormat(LOCALE[lang], { timeZone: zone, day: "numeric", month: "short", hour: "numeric", minute: "2-digit", ...(hourCycle ? { hourCycle } : {}) }).format(d);
  };

  return (
    <div className="mt-5 space-y-4" data-server-sync>
      <div className="px-1">
        <h3 className="text-[0.98rem] font-semibold">{t.title}</h3>
        <p className="mt-1 text-[0.84rem] leading-relaxed text-white/55">{t.intro}</p>
      </div>
      <ProviderCard provider="google" p={status.google} busy={busy} when={when} onStart={start} onStop={() => setStopping("google")} onChoose={() => setChoosing("google")} />
      {microsoft && <ProviderCard provider="microsoft" p={microsoft} busy={busy} when={when} onStart={start} onStop={() => setStopping("microsoft")} onChoose={() => setChoosing("microsoft")} />}

      {bothCalendars && (
        <div className="surface rounded-2xl p-5 sm:p-6" data-sync-invitations>
          <p className="text-[0.92rem] font-medium">{t.invitations.title}</p>
          <p className="mt-1 text-[0.8rem] text-white/55">{t.invitations.hint}</p>
          <div role="radiogroup" aria-label={t.invitations.title} className="mt-3 flex flex-wrap gap-2">
            {(["google", "outlook"] as const).map((from) => {
              const on = (status.invitationsFrom ?? "google") === from;
              return (
                <button
                  key={from}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={busy !== null}
                  onClick={() => !on && void setInvitations(from)}
                  className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-[0.84rem] font-medium transition-colors disabled:opacity-50 ${on ? "border-white/35 bg-white/[0.1] text-white" : "border-white/12 text-white/70 hover:border-white/25 hover:text-white"}`}
                >
                  {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                  {t.invitations[from]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {stopping && (
        <Dialog
          title={t.stopTitle}
          size="sm"
          onClose={() => busy === null && setStopping(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setStopping(null)} disabled={busy !== null} data-autofocus>
                {t.keep}
              </Button>
              <Button variant="danger" onClick={() => void stop(stopping)} busy={busy === `stop:${stopping}`} data-sync-stop-confirm>
                {busy === `stop:${stopping}` ? t.stopping : t.stopConfirm}
              </Button>
            </>
          }
        >
          <p className="text-[0.9rem] leading-relaxed text-white/75">{t.stopMessage[stopping][which(heldParts(stopping === "google" ? status.google : (status.microsoft ?? status.google)))]}</p>
          {stopping === "microsoft" && <p className="mt-3 text-[0.82rem] leading-relaxed text-white/55">{t.removeAccess}</p>}
        </Dialog>
      )}

      {choosing && <ListChooser provider={choosing} onClose={() => setChoosing(null)} />}

      {result && (
        <Dialog
          title={result.title}
          size="sm"
          onClose={() => setResult(null)}
          footer={
            <Button variant="primary" onClick={() => setResult(null)} data-autofocus>
              {t.ok}
            </Button>
          }
        >
          <p className="text-[0.9rem] leading-relaxed text-white/75" data-sync-result={result.ok ? "ok" : "failed"}>
            {result.body}
          </p>
        </Dialog>
      )}
    </div>
  );
}

function ProviderCard({
  provider,
  p,
  busy,
  when,
  onStart,
  onStop,
  onChoose,
}: {
  provider: Provider;
  p: ProviderStatus;
  busy: string | null;
  when: (iso: string) => string;
  onStart: (provider: Provider, parts: readonly Part[]) => void;
  onStop: () => void;
  onChoose: () => void;
}) {
  const t = useSyncT();
  const s = useAgenda();
  const held = heldParts(p);
  const opening = busy === `start:${provider}`;
  // the parts to sign in for: the ones that need a new sign-in, else the ones that are off (the server adds the connected ones)
  const reconnecting = (["calendar", "tasks"] as const).filter((part) => p[part] === "reconnect");
  const toConnect = reconnecting.length > 0 ? reconnecting : (["calendar", "tasks"] as const).filter((part) => p[part] === "off");
  const listId = provider === "google" ? s.prefs.gtasksListId : s.prefs.todoListId;
  const listName = provider === "google" ? s.prefs.gtasksListName : s.prefs.todoListName;
  const tasksOn = p.tasks === "active" || p.tasks === "adopting";
  const listGone = !!listId && p.tasksListGone === listId;

  const row = (part: Part) => {
    const st = p[part];
    const needsList = part === "tasks" && tasksOn && (!listId || listGone);
    const body = st === "off" ? null : st === "adopting" ? t.adopting[provider][part] : st === "active" ? t.active[provider][part] : t.reconnect[provider][part];
    const last = part === "calendar" ? p.lastSyncAt : p.tasksLastSyncAt;
    return (
      <li key={part} className="flex items-start gap-4 px-5 py-4 sm:px-6" data-sync-part={`${provider}-${part}`} data-sync-state={st}>
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-white/75 [&>svg]:h-[18px] [&>svg]:w-[18px]">
          {part === "calendar" ? <CalendarDays /> : <ListChecks />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <span className="text-[0.92rem] font-medium">{t.parts[provider][part]}</span>
            <Pill tone={needsList ? "needsList" : st}>{needsList ? t.state.needsList : t.state[st]}</Pill>
          </div>
          {body && <p className="mt-1.5 text-[0.82rem] leading-relaxed text-white/60">{body}</p>}
          {st === "adopting" && p.pendingPhones > 0 && <p className="mt-1 text-[0.82rem] leading-relaxed text-white/60">{t.pendingPhones(p.pendingPhones)}</p>}
          {st === "active" && last && <p className="mt-1 text-[0.78rem] text-white/45">{t.lastSync(when(last))}</p>}
          {part === "tasks" && tasksOn && (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
              {listId && listName && !listGone && <span className="text-[0.84rem] text-white/80">{t.list.label(listName)}</span>}
              {needsList && <span className="text-[0.82rem] text-warm">{listGone ? t.list.goneHint[provider] : t.list.needsHint[provider]}</span>}
              <Button onClick={onChoose} disabled={busy !== null} className="h-8 px-3 text-[0.82rem]" data-sync-choose={provider}>
                {listId && !listGone ? t.list.change : t.list.choose}
              </Button>
            </div>
          )}
        </div>
      </li>
    );
  };

  // nothing connected yet: one sign-in for both parts (the provider's screen can leave one out)
  const fresh = held.length === 0;
  return (
    <div className="surface overflow-hidden rounded-2xl" data-sync-provider={provider}>
      <div className="border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <p className="text-[0.95rem] font-semibold">{t.names[provider]}</p>
        {p.account && <p className="mt-0.5 text-[0.82rem] break-all text-white/55">{t.account[provider](p.account)}</p>}
        {fresh && <p className="mt-1.5 text-[0.84rem] leading-relaxed text-white/60">{t.offer[provider]}</p>}
      </div>
      {!fresh && <ul className="divide-y divide-white/[0.06]">{(["calendar", "tasks"] as const).map(row)}</ul>}
      <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] px-5 py-4 sm:px-6">
        {toConnect.length > 0 && (
          <Button variant={fresh || toConnect.some((part) => p[part] === "reconnect") ? "primary" : "secondary"} onClick={() => onStart(provider, toConnect)} busy={opening} disabled={busy !== null} data-sync-connect={provider}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            {opening
              ? t.connecting[provider]
              : fresh
                ? t.connect
                : toConnect.some((part) => p[part] === "reconnect")
                  ? t.reconnectButton
                  : toConnect[0] === "tasks"
                    ? t.tasksOfferButton[provider]
                    : t.calendarOfferButton[provider]}
          </Button>
        )}
        {!fresh && toConnect.length === 1 && p[toConnect[0]] === "off" && <p className="w-full text-[0.8rem] leading-relaxed text-white/50 sm:w-auto sm:flex-1">{toConnect[0] === "tasks" ? t.tasksOffer[provider] : t.calendarOffer[provider]}</p>}
        {held.length > 0 && (
          <button type="button" onClick={onStop} disabled={busy !== null} className="ml-auto text-[0.82rem] font-medium text-accent-soft underline-offset-2 hover:underline disabled:opacity-50" data-sync-stop={provider}>
            {t.stop}
          </button>
        )}
      </div>
    </div>
  );
}

/** The task lists of the account, read live when this opens (the server allows 30 reads an hour). */
function ListChooser({ provider, onClose }: { provider: Provider; onClose: () => void }) {
  const t = useSyncT();
  const s = useAgenda();
  const toast = useToast();
  const current = provider === "google" ? s.prefs.gtasksListId : s.prefs.todoListId;
  const [lists, setLists] = useState<TaskList[] | "loading" | "failed">("loading");
  const [picked, setPicked] = useState<string | null>(current);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let gone = false;
    serverSync.taskLists(provider).then(
      (found) => {
        if (gone) return;
        setLists(found);
        // nothing chosen yet: the account's default list is offered first
        setPicked((was) => (was && found.some((l) => l.id === was) ? was : (found.find((l) => l.isDefault)?.id ?? found[0]?.id ?? null)));
      },
      (error) => {
        if (gone) return;
        setLists("failed");
        if (error instanceof SyncError && error.reason === "rate_limited") toast(t.reasons.rate_limited, { tone: "error" });
      },
    );
    return () => {
      gone = true;
    };
  }, [provider, t, toast]);

  const save = async () => {
    if (!Array.isArray(lists)) return;
    const list = lists.find((l) => l.id === picked);
    if (!list) return;
    setSaving(true);
    try {
      await updatePreferences(provider === "google" ? { gtasksListId: list.id, gtasksListName: list.name.slice(0, 256) } : { todoListId: list.id, todoListName: list.name.slice(0, 256) });
      toast(t.list.saved(list.name));
      onClose();
    } catch {
      toast(t.list.saveFailed, { tone: "error" });
      setSaving(false);
    }
  };

  return (
    <Dialog
      title={t.list.title}
      size="sm"
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t.list.cancel}
          </Button>
          <Button variant="primary" onClick={() => void save()} busy={saving} disabled={!Array.isArray(lists) || !picked} data-sync-list-save>
            {t.list.save}
          </Button>
        </>
      }
    >
      {lists === "loading" ? (
        <p className="text-[0.88rem] text-white/60">{t.list.loading}</p>
      ) : lists === "failed" ? (
        <p className="text-[0.88rem] text-white/70" role="alert">
          {t.list.failed[provider]}
        </p>
      ) : lists.length === 0 ? (
        <p className="text-[0.88rem] text-white/60">{t.list.empty}</p>
      ) : (
        <div role="radiogroup" aria-label={t.list.title} className="flex flex-col gap-2" data-sync-lists>
          {lists.map((l) => {
            const on = picked === l.id;
            return (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(l.id)}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-[0.9rem] transition-colors ${on ? "border-white/35 bg-white/[0.07]" : "border-white/10 hover:border-white/20"}`}
              >
                <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${on ? "bg-inverse text-on-inverse" : "border-2 border-white/25"}`}>
                  {on && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0 break-words">{l.isDefault ? t.list.defaultName[provider](l.name) : l.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </Dialog>
  );
}
