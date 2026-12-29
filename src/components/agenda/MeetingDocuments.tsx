"use client";

import { useEffect, useRef, useState } from "react";
import { Archive, File, FileText, Film, Image as ImageIcon, Music, Plus, Trash2 } from "lucide-react";
import { categoryOf, DocumentError, documents, DOCUMENT_MAX_MB, formatSize, INLINE_TYPES, resolveType, toDocument, ACCEPT, type DocumentCategory, type DocumentRecord, type Quota } from "@/lib/agenda/documents";
import { useDocT, type DocumentsDict } from "@/lib/agenda/documentsI18n";
import { displayZone, useAgenda } from "@/lib/agenda/store";
import { dayKey, fmtDay } from "@/lib/agenda/time";
import { LIVE } from "@/lib/agenda/config";
import { useLang } from "@/lib/language";
import { Button, Dialog, useToast } from "./ui";

/*
 * Documents on a meeting (W4, the web screen of W5), as the app's
 * MeetingAttachmentsSection with documents in the cloud: the meeting's files
 * (live from users/{uid}/documents), Add file, open, remove (asked first) and
 * the storage meter. Files another device is still uploading are left out
 * until they are ready, as in the app. Shown where the server offers documents
 * (op quota answers available, the pilot); elsewhere the old line says the
 * attachments stay in the mobile app.
 */

/** Whether documents are offered to this account: asked once per page load (a failed ask means no). */
let availability: Promise<boolean> | null = null;
export function documentsOffered(): Promise<boolean> {
  if (!LIVE) return Promise.resolve(false);
  availability ??= documents.quota().then(
    (r) => r.available,
    () => {
      availability = null;
      return false;
    },
  );
  return availability;
}

/** Whether documents are offered (null while that is being asked). */
export function useDocumentsOffered(): boolean | null {
  const [offered, setOffered] = useState<boolean | null>(null);
  useEffect(() => {
    let gone = false;
    void documentsOffered().then((on) => !gone && setOffered(on));
    return () => {
      gone = true;
    };
  }, []);
  return offered;
}

const ICONS: Record<DocumentCategory, typeof File> = { documents: FileText, images: ImageIcon, videos: Film, audio: Music, archives: Archive };

function errorText(t: DocumentsDict, error: unknown): string {
  const reason = error instanceof DocumentError ? error.reason : "generic";
  if (reason === "too_large") return t.error.too_large(DOCUMENT_MAX_MB);
  const known = t.error[reason as Exclude<keyof DocumentsDict["error"], "too_large">];
  return typeof known === "string" ? known : t.error.generic;
}

type Upload = { key: string; name: string; share: number };

export function MeetingDocuments({ meetingId, fallback }: { meetingId: string; fallback: string }) {
  const offered = useDocumentsOffered();
  if (offered === null) return null;
  if (!offered) return <p className="text-white/65">{fallback}</p>;
  return <DocumentsList meetingId={meetingId} />;
}

function DocumentsList({ meetingId }: { meetingId: string }) {
  const t = useDocT();
  const lang = useLang();
  const s = useAgenda();
  const toast = useToast();
  const uid = s.user?.uid;
  const zone = displayZone(s);
  const [records, setRecords] = useState<DocumentRecord[] | "loading" | "failed">("loading");
  const [usage, setUsage] = useState<Quota | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [removing, setRemoving] = useState<DocumentRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  // the files this page added (never "added on another device")
  const [mine, setMine] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    if (!uid) return;
    let stop: (() => void) | undefined;
    let gone = false;
    void import("@/lib/agenda/firebase").then((f) => {
      if (gone) return;
      const a = f.listenDocuments(
        uid,
        meetingId,
        (docs) => setRecords(docs.map((d) => toDocument(d.id, d.data)).filter((d): d is DocumentRecord => !!d)),
        () => setRecords("failed"),
      );
      const b = f.listenDocumentUsage(
        uid,
        (data) => {
          if (!data) return;
          const n = (v: unknown) => (typeof v === "number" && v >= 0 ? v : 0);
          setUsage((was) => ({ plan: was?.plan ?? "", limitBytes: n(data.limitBytes) || (was?.limitBytes ?? 0), usedBytes: n(data.usedBytes), reservedBytes: n(data.reservedBytes), count: n(data.count), maxFileBytes: was?.maxFileBytes ?? 0, overBy: Math.max(0, n(data.usedBytes) - (n(data.limitBytes) || (was?.limitBytes ?? 0))) }));
        },
        () => undefined,
      );
      stop = () => {
        a();
        b();
      };
    });
    // the plan's limit and what is over it come with the quota answer
    documents.quota().then(
      (r) => !gone && r.available && setUsage((was) => (was ? { ...r.quota, usedBytes: was.usedBytes, count: was.count } : r.quota)),
      () => undefined,
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, [uid, meetingId]);

  const add = async (files: FileList | null) => {
    const list = files ? Array.from(files) : [];
    if (picker.current) picker.current.value = "";
    if (list.length === 0) return;
    let added = 0;
    for (const file of list) {
      // checked here first, as the app does: nothing is reserved for a file the server would refuse
      if (!categoryOf(resolveType(file.type, file.name))) {
        toast(t.fileFailed(file.name, t.error.unsupported_type), { tone: "error" });
        continue;
      }
      const key = `${Date.now()}-${Math.random()}`;
      setUploads((u) => [...u, { key, name: file.name, share: 0 }]);
      try {
        const record = await documents.add(file, meetingId, (share) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, share } : x))));
        if (record) setMine((was) => new Set(was).add(record.id));
        added += 1;
      } catch (error) {
        toast(t.fileFailed(file.name, errorText(t, error)), { tone: "error" });
      } finally {
        setUploads((u) => u.filter((x) => x.key !== key));
      }
    }
    if (added > 0) toast(t.added(added));
  };

  const open = async (d: DocumentRecord) => {
    const inline = INLINE_TYPES.has(d.mimeType);
    // a tab opened right on the click (a tab opened after the answer would be blocked), pointed at the file once it is known
    const tab = inline ? window.open("about:blank", "_blank") : null;
    try {
      const url = await documents.openUrl(d.id, inline);
      if (tab) {
        tab.opener = null;
        tab.location.replace(url);
      } else {
        // a download: the file's own name comes with the signed address
        const link = document.createElement("a");
        link.href = url;
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (error) {
      tab?.close();
      toast(errorText(t, error), { tone: "error" });
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await documents.remove(removing.id);
      toast(t.removed);
      setRemoving(null);
    } catch (error) {
      toast(errorText(t, error), { tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  // another device's files show once they are ready; this page's own uploads show their progress instead
  const shown = Array.isArray(records) ? records.filter((d) => d.status === "ready").sort((x, y) => (x.createdAt < y.createdAt ? -1 : 1)) : [];
  const added = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : fmtDay(dayKey(d, zone), lang, { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <div className="space-y-2.5" data-documents>
      <p className="text-[0.82rem] leading-relaxed text-white/55">{t.notice}</p>
      {records === "loading" ? (
        <p className="text-[0.86rem] text-white/55">{t.loading}</p>
      ) : records === "failed" ? (
        <p className="text-[0.86rem] text-white/65" role="alert">
          {t.loadError}
        </p>
      ) : shown.length === 0 && uploads.length === 0 ? (
        <p className="text-[0.86rem] text-white/55">{t.empty}</p>
      ) : (
        <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08]">
          {shown.map((d) => {
            const Icon = ICONS[d.category] ?? File;
            return (
              <li key={d.id} className="flex items-center gap-3 px-3 py-2.5" data-document={d.id}>
                <Icon className="h-4 w-4 shrink-0 text-white/55" aria-label={t.category[d.category]} />
                <button type="button" onClick={() => void open(d)} className="min-w-0 flex-1 text-left" aria-label={t.open(d.name)} data-document-open>
                  <span className="block truncate text-[0.88rem] font-medium text-white/90 hover:underline">{d.name}</span>
                  <span className="block text-[0.76rem] text-white/50">
                    {t.meta(formatSize(d.size, lang), added(d.readyAt ?? d.createdAt))}
                    {d.source !== "web" && !mine.has(d.id) && ` · ${t.otherDevice}`}
                  </span>
                </button>
                <button type="button" onClick={() => setRemoving(d)} aria-label={t.remove(d.name)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/50 hover:bg-white/[0.06] hover:text-white" data-document-remove>
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            );
          })}
          {uploads.map((u) => (
            <li key={u.key} className="px-3 py-2.5" data-document-uploading>
              <p className="truncate text-[0.88rem] text-white/80">{u.name}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(u.share * 100)} aria-label={u.name}>
                  <div className="h-full rounded-full bg-white/70 transition-[width]" style={{ width: `${Math.round(u.share * 100)}%` }} />
                </div>
                <span className="shrink-0 text-[0.74rem] text-white/50 tabular-nums">{t.uploadingShare(Math.round(u.share * 100))}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input ref={picker} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => void add(e.target.files)} data-document-input />
        <Button onClick={() => picker.current?.click()} disabled={uploads.length > 0 || records === "failed"} className="h-9 px-3.5 text-[0.84rem]" data-document-add>
          <Plus className="h-4 w-4" aria-hidden />
          {t.add}
        </Button>
        {usage && usage.limitBytes > 0 && <span className="text-[0.78rem] text-white/50" data-document-quota>{t.quota(formatSize(usage.usedBytes, lang), formatSize(usage.limitBytes, lang))}</span>}
      </div>
      {usage && usage.limitBytes > 0 && (
        <div className="h-1 overflow-hidden rounded-full bg-white/[0.08]" aria-hidden>
          <div className={`h-full rounded-full ${usage.overBy > 0 ? "bg-accent" : "bg-white/50"}`} style={{ width: `${Math.min(100, Math.round((usage.usedBytes / usage.limitBytes) * 100))}%` }} />
        </div>
      )}
      {usage && usage.overBy > 0 && <p className="text-[0.8rem] text-warm">{t.overLimit(formatSize(usage.overBy, lang))}</p>}
      <p className="text-[0.76rem] text-white/45">{t.limits(DOCUMENT_MAX_MB)}</p>

      {removing && (
        <Dialog
          title={t.removeTitle}
          size="sm"
          onClose={() => !busy && setRemoving(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setRemoving(null)} disabled={busy} data-autofocus>
                {t.keep}
              </Button>
              <Button variant="danger" onClick={() => void remove()} busy={busy} data-document-remove-confirm>
                {t.removeConfirm}
              </Button>
            </>
          }
        >
          <p className="text-[0.9rem] leading-relaxed text-white/75">{t.removeMessage(removing.name)}</p>
        </Dialog>
      )}
    </div>
  );
}
