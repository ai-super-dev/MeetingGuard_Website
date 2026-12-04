"use client";

import { useState } from "react";
import { ChevronRight, Copy, MailCheck, MailOpen, X } from "lucide-react";
import { useAs } from "@/lib/agenda/assistantI18n";
import { formatWhen, type Lang, type WatchItem, type WatchList } from "@/lib/agenda/matters";
import { Button, IconButton, useToast } from "../ui";
import { ConfirmDialog, Panel } from "./shared";

/**
 * "Watch a thread" (the app's matters screen, A4 part 2): the owner forwards
 * an email from their connected Outlook mailbox to the assistant's address and
 * it waits here. Opening one drafts a reply as a new matter (one model call);
 * the owner reads it back and confirms it as any matter, so nothing is sent
 * before that. Removing one sends nothing.
 * Shown when the owner can watch threads (a mailbox is connected and new
 * matters send from it), when emails still wait from before, or when the
 * mailbox is connected but sending from it is switched off (the panel then
 * says so, and where to switch it on).
 */
export function WatchPanel({
  watch,
  sendingOff = false,
  lang,
  zone,
  busy,
  onOpen,
  onDismiss,
}: {
  watch: WatchList;
  /** The mailbox is connected, but "New matters send from my mailbox" is off (so watching is off too). */
  sendingOff?: boolean;
  lang: Lang;
  zone: string;
  /** The email being opened or removed (every row waits meanwhile). */
  busy: string | null;
  onOpen: (item: WatchItem) => void;
  onDismiss: (item: WatchItem) => Promise<void>;
}) {
  const t = useAs();
  const toast = useToast();
  const [asking, setAsking] = useState<WatchItem | null>(null);
  const [removing, setRemoving] = useState(false);

  const copy = async (address: string) => {
    try {
      await navigator.clipboard.writeText(address);
      toast(t.watch.copied);
    } catch {
      // the address stays selectable on screen
    }
  };

  const remove = async () => {
    if (!asking) return;
    setRemoving(true);
    try {
      await onDismiss(asking);
    } finally {
      setRemoving(false);
      setAsking(null);
    }
  };

  return (
    <Panel title={t.watch.title}>
      {watch.available && watch.address ? (
        <>
          <p className="text-[0.84rem] leading-relaxed text-white/60">{t.watch.how}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <p className="w-full min-w-0 rounded-xl sm:w-auto sm:flex-1 border border-white/[0.08] bg-white/[0.04] px-3 py-2 font-mono text-[0.84rem] break-all select-all">{watch.address}</p>
            <Button onClick={() => void copy(watch.address ?? "")} className="h-9">
              <Copy className="h-4 w-4" aria-hidden />
              {t.watch.copy}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-[0.84rem] leading-relaxed text-white/60">{sendingOff ? t.watch.sendingOff : t.watch.notAvailable}</p>
      )}
      {watch.items.length > 0 && (
        <ul className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08]">
          {watch.items.map((item) => {
            const from = item.fromName ?? item.fromEmail ?? t.watch.unknownSender;
            const working = busy === item.id;
            const off = busy !== null || !watch.available;
            const when = formatWhen(item.receivedAt, lang, zone);
            return (
              <li key={item.id} className="flex items-center">
                <button
                  type="button"
                  onClick={() => onOpen(item)}
                  disabled={off}
                  aria-busy={working || undefined}
                  title={item.drafted ? t.watch.review : t.watch.open}
                  className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-white/[0.035] disabled:cursor-not-allowed disabled:hover:bg-transparent"
                >
                  <span aria-hidden className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.drafted ? "bg-[#1fa37a]/12 text-[#1fa37a]" : "bg-[#7c6cf0]/12 text-[color:color-mix(in_srgb,#7c6cf0_70%,var(--color-white))]"}`}>
                    {item.drafted ? <MailCheck className="h-[18px] w-[18px]" /> : <MailOpen className="h-[18px] w-[18px]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate text-[0.9rem] font-medium">{from}</span>
                      <span className="ml-auto shrink-0 text-[0.72rem] text-white/45 max-sm:hidden">{when}</span>
                    </span>
                    <span className="block truncate text-[0.84rem] text-white/80">{item.subject || t.watch.noSubject}</span>
                    <span className={`block truncate text-[0.76rem] ${item.drafted ? "text-[color:color-mix(in_srgb,#1fa37a_70%,var(--color-white))]" : "text-white/50"}`}>
                      {item.drafted ? t.watch.drafted : item.preview}
                    </span>
                    {/* on a phone the time gets its own line, so the sender's name keeps the room */}
                    <span className="block text-[0.72rem] text-white/45 sm:hidden">{when}</span>
                  </span>
                  {working ? (
                    <span aria-hidden className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-white/70" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/40" aria-hidden />
                  )}
                </button>
                <IconButton label={t.watch.dismiss} onClick={() => setAsking(item)} disabled={busy !== null} className="mr-1.5">
                  <X className="h-4 w-4" />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
      {asking && (
        <ConfirmDialog
          title={t.watch.dismissTitle}
          message={t.watch.dismissMessage}
          confirm={t.watch.dismissConfirm}
          keep={t.watch.dismissKeep}
          busy={removing}
          onConfirm={() => void remove()}
          onClose={() => setAsking(null)}
        />
      )}
    </Panel>
  );
}
