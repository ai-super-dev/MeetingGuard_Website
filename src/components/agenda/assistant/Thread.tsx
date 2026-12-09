"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Forward, Loader2, Paperclip } from "lucide-react";
import { useAs } from "@/lib/agenda/assistantI18n";
import { formatWhen, ownerEmailNote, splitQuoted, type Lang, type Loaded, type MatterEmail } from "@/lib/agenda/matters";
import { Note, Panel } from "./shared";

/** The newest this many are shown (matters.ts THREAD_MAX). */
const SHOWN = 150;

/**
 * Every email of a matter, oldest first, sent and received (A6): who wrote it
 * to whom, the subject, the time and the whole text, whether it went out or
 * bounced, and a note on emails the owner added by forwarding. An email from
 * the owner's own address says whether it also went to the contacts (as in the
 * app). Older quoted text is folded. Read live from the owner's own records.
 */
export function Thread({
  emails,
  bounced,
  purged,
  contacts,
  lang,
  zone,
}: {
  emails: Loaded<MatterEmail[]>;
  bounced: string[];
  purged: boolean;
  /** The matter's contacts (name and address), to say whom an email of the owner reached. */
  contacts: { name: string; email: string }[];
  lang: Lang;
  zone: string;
}) {
  const t = useAs();
  return (
    <Panel title={t.thread.title} extra={emails.state === "ready" && emails.value.length > 0 ? <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[0.72rem] text-white/60">{emails.value.length}</span> : undefined}>
      {purged && <Note className="mb-3">{t.thread.purged}</Note>}
      {emails.state === "loading" && <Loader2 className="h-5 w-5 animate-spin text-white/45" aria-hidden />}
      {emails.state === "error" && <p className="text-[0.86rem] text-accent-soft">{t.thread.loadFailed}</p>}
      {emails.state === "ready" && emails.value.length === 0 && <p className="text-[0.86rem] text-white/50">{t.thread.empty}</p>}
      {emails.state === "ready" && emails.value.length > 0 && (
        <>
          {emails.value.length >= SHOWN && <p className="mb-3 text-[0.78rem] text-white/45">{t.thread.older(SHOWN)}</p>}
          <ol className="space-y-3">
            {emails.value.map((e) => (
              <EmailItem key={e.id} email={e} bounced={bounced} contacts={contacts} lang={lang} zone={zone} />
            ))}
          </ol>
        </>
      )}
    </Panel>
  );
}

function EmailItem({ email: e, bounced, contacts, lang, zone }: { email: MatterEmail; bounced: string[]; contacts: { name: string; email: string }[]; lang: Lang; zone: string }) {
  const t = useAs();
  const [open, setOpen] = useState(false);
  const { body, quoted } = splitQuoted(e.text);
  const out = e.direction === "outbound";
  // client feedback of December 7: an email from the owner's own address says it came by email
  const fromOwner = !out && e.senderRole === "owner";
  const who = out ? e.from.name || t.thread.assistant : fromOwner ? t.thread.youByEmail : e.from.name || e.from.email;
  // whether it also went to the contacts (its To and Cc), and that the assistant does not act on it by itself
  const ownerNote = fromOwner ? ownerEmailNote(e, contacts, lang) : null;
  const notDelivered = out ? [...e.to, ...e.cc].filter((a) => bounced.includes(a.toLowerCase())) : [];
  // "sending" is kept by the server only when it could not confirm the delivery: the label says that
  const state = t.thread.state[e.status];
  // the green is mixed with the theme's ink, so the small label is readable in light mode too
  const stateTone =
    e.status === "failed"
      ? "bg-accent/15 text-accent-soft"
      : e.status === "test" || e.status === "sending"
        ? "bg-warm/12 text-warm"
        : out
          ? "bg-[#1fa37a]/12 text-[color:color-mix(in_srgb,#1fa37a_62%,var(--color-white))]"
          : "bg-white/[0.06] text-white/60";
  return (
    <li className={`rounded-xl border p-3.5 ${out ? "border-[#4f8df9]/20 bg-[#4f8df9]/[0.04]" : "border-white/[0.08] bg-white/[0.02]"}`}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <span aria-hidden className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${out ? "bg-[#4f8df9]/15 text-[color:color-mix(in_srgb,#4f8df9_75%,var(--color-white))]" : "bg-white/[0.07] text-white/65"}`}>
          {out ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownLeft className="h-3.5 w-3.5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.9rem] font-semibold">
            {who} <span className="font-normal text-white/50">&lt;{e.from.email}&gt;</span>
          </p>
          <p className="truncate text-[0.78rem] text-white/50">{t.thread.to(e.to.join(", "))}</p>
          {e.cc.length > 0 && <p className="truncate text-[0.78rem] text-white/50">{t.thread.cc(e.cc.join(", "))}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <time dateTime={e.at} className="text-[0.76rem] text-white/50">
            {formatWhen(e.at, lang, zone)}
          </time>
          {state && <span className={`rounded-full px-2 py-0.5 text-[0.7rem] font-medium ${stateTone}`}>{state}</span>}
        </div>
      </div>
      <p className="mt-2.5 text-[0.9rem] font-medium break-words">{e.subject || t.thread.noSubject}</p>
      {e.forwarded && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[0.78rem] text-white/55">
          <Forward className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {t.thread.forwarded}
        </p>
      )}
      {ownerNote && (
        <p className="mt-1.5 text-[0.78rem] text-white/55">{ownerNote.sentToContact ? t.thread.ownerAlsoSent(ownerNote.names) : ownerNote.names ? t.thread.ownerNotSent(ownerNote.names) : t.thread.ownerNotSentNoName}</p>
      )}
      {e.autoReply && <p className="mt-1.5 text-[0.78rem] text-white/55">{t.thread.autoReply}</p>}
      {notDelivered.map((a) => (
        <p key={a} className="mt-1.5 text-[0.78rem] font-medium text-accent-soft">
          {t.thread.bounced(a)}
        </p>
      ))}
      {body && <p className="mt-2 text-[0.88rem] leading-relaxed break-words whitespace-pre-wrap text-white/80">{body}</p>}
      {quoted && (
        <div className="mt-2">
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-[0.78rem] font-medium text-white/55 hover:text-white">
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
            {open ? t.thread.hideQuoted : t.thread.showQuoted}
          </button>
          {open && <p className="mt-2 border-l-2 border-white/10 pl-3 text-[0.82rem] leading-relaxed break-words whitespace-pre-wrap text-white/55">{quoted}</p>}
        </div>
      )}
      {e.attachments.length > 0 && (
        <p className="mt-2 flex items-center gap-1.5 text-[0.76rem] text-white/50">
          <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {t.thread.attachments(e.attachments.join(", "))}
        </p>
      )}
    </li>
  );
}
