"use client";

import { useCallback, useId, useState, type ReactNode } from "react";
import { useAs } from "@/lib/agenda/assistantI18n";
import { MatterError } from "@/lib/agenda/matters";
import { Button, Dialog, inputClass, useToast } from "../ui";

/* ---------- Errors ---------- */

/** A consent_required answer anywhere shows the consent (the page listens). */
const consentListeners = new Set<() => void>();

export function onConsentRequired(listener: () => void) {
  consentListeners.add(listener);
  return () => {
    consentListeners.delete(listener);
  };
}

/** The words for a failed matter call: the server's reason first, then the kind of failure. */
export function useErrorText() {
  const t = useAs();
  return useCallback(
    (error: unknown): string => {
      const e = error instanceof MatterError ? error : null;
      const reason = e?.reason ?? null;
      if (reason === "rate_limited" && e?.limit && t.errors.limit[e.limit]) return t.errors.limit[e.limit];
      if (reason === "stale_draft") return t.errors.stale;
      // a refusal says why when the server knows (the time passed, the matter is paused, ...)
      if (reason === "not_allowed") return (e?.why && t.errors.why[e.why]) || t.errors.notAllowed;
      if (reason === "consent_required") {
        for (const listener of [...consentListeners]) listener();
        return t.errors.consent;
      }
      if (reason === "not_configured") return t.errors.unavailable;
      if (reason === "not_found") return t.errors.notFound;
      const code = e?.code ?? "";
      // not signed in any more, or an account whose email is not verified yet
      if (reason === "unauthenticated" || code === "functions/unauthenticated") return t.errors.signIn;
      // the connection text only when the browser really is offline
      if (typeof navigator !== "undefined" && !navigator.onLine) return t.errors.network;
      if (code === "functions/deadline-exceeded") return t.errors.timeout;
      // the server could not reach the AI or the email service (it answers "unavailable")
      if (reason === "upstream_error" || code === "functions/unavailable" || code === "functions/internal") return t.errors.busy;
      return t.errors.generic;
    },
    [t],
  );
}

/**
 * Runs one action at a time: while it runs every button of the panel is off,
 * so a double click never asks the server twice. A failure shows as a toast.
 */
export function useRunner<K extends string>() {
  const [busy, setBusy] = useState<K | null>(null);
  const toast = useToast();
  const errorText = useErrorText();
  const run = useCallback(
    async (key: K, work: () => Promise<void>) => {
      setBusy(key);
      try {
        await work();
      } catch (error) {
        toast(errorText(error), { tone: "error" });
      } finally {
        setBusy(null);
      }
    },
    [toast, errorText],
  );
  return { busy, run };
}

/* ---------- Layout ---------- */

export function Panel({ title, children, className = "", extra, id }: { title?: ReactNode; children: ReactNode; className?: string; extra?: ReactNode; id?: string }) {
  const headingId = useId();
  return (
    <section aria-labelledby={title ? headingId : undefined} id={id} className={`surface rounded-2xl p-4 sm:p-5 ${className}`}>
      {title && (
        <div className="mb-3 flex items-center gap-3">
          <h2 id={headingId} className="min-w-0 flex-1 text-[1rem] font-semibold">
            {title}
          </h2>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

/** A multi-line box with its label (the label is visible, as the app's). */
export function TextBox({
  label,
  value,
  onChange,
  placeholder,
  max,
  rows = 3,
  disabled,
  onSubmit,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max: number;
  rows?: number;
  disabled?: boolean;
  /** Ctrl or Cmd + Enter. */
  onSubmit?: () => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[0.8rem] font-medium text-white/65">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && onSubmit) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={placeholder}
        maxLength={max}
        rows={rows}
        disabled={disabled}
        className={`${inputClass} h-auto! resize-y py-2.5 leading-relaxed`}
      />
    </div>
  );
}

/** A plain line of text in a field (the new time of a meeting). */
export function LineBox({ label, value, onChange, placeholder, max, disabled, onSubmit }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; max: number; disabled?: boolean; onSubmit?: () => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[0.8rem] font-medium text-white/65">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onSubmit) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={placeholder}
        maxLength={max}
        disabled={disabled}
        autoComplete="off"
        className={inputClass}
      />
    </div>
  );
}

/** An email exactly as it goes out (or came in): its header lines, then the whole text. */
export function EmailView({ from, to, cc, subject, text }: { from?: string; to: string[]; cc: string[]; subject: string; text: string }) {
  const t = useAs();
  // a long address has no space to break at: it wraps anywhere, so it never leaves its box on a phone
  const line = "text-[0.8rem] [overflow-wrap:anywhere] text-white/55";
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
      {from !== undefined && (
        <p className={line}>
          {t.email.from}: {from}
        </p>
      )}
      <p className={line}>
        {t.email.to}: {to.join(", ")}
      </p>
      {cc.length > 0 && (
        <p className={line}>
          {t.email.cc}: {cc.join(", ")}
        </p>
      )}
      <p className="mt-2 text-[0.9rem] font-medium [overflow-wrap:anywhere]">
        {t.email.subject}: {subject}
      </p>
      <p className="mt-2 text-[0.9rem] leading-relaxed break-words whitespace-pre-wrap text-white/85">{text}</p>
    </div>
  );
}

/** Asks before something that cannot be undone. */
export function ConfirmDialog({
  title,
  message,
  confirm,
  keep,
  danger = true,
  busy,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  confirm: string;
  keep: string;
  danger?: boolean;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      title={title}
      size="sm"
      onClose={() => !busy && onClose()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy} data-autofocus>
            {keep}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} busy={busy}>
            {confirm}
          </Button>
        </>
      }
    >
      <p className="text-[0.9rem] leading-relaxed text-white/75">{message}</p>
    </Dialog>
  );
}

/** A short note in a coloured box: info, warning or success. */
export function Note({ tone = "info", children, className = "" }: { tone?: "info" | "warning" | "ok"; children: ReactNode; className?: string }) {
  const tones = {
    info: "border-[#4f8df9]/25 bg-[#4f8df9]/[0.08]",
    warning: "border-warm/30 bg-warm/[0.07]",
    ok: "border-[#1fa37a]/30 bg-[#1fa37a]/[0.09]",
  };
  return <div className={`rounded-xl border px-3.5 py-2.5 text-[0.86rem] leading-relaxed text-white/85 ${tones[tone]} ${className}`}>{children}</div>;
}
