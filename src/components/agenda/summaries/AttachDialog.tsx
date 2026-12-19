"use client";

/*
 * "Choose a meeting" / "Move to another meeting": the meetings of one day
 * (the summary's date first), a series as that day's date, cancelled ones
 * marked. Files the summary under the master meeting and, for a series, the
 * ORIGINAL date of that occurrence (what the server expects).
 */

import { useState } from "react";
import { ChevronLeft, ChevronRight, Repeat } from "lucide-react";
import { useAgenda } from "@/lib/agenda/store";
import { summaryActions, type SummaryError } from "@/lib/agenda/summaries";
import { attachStartDay, errorKey, isCurrentMeeting, meetingsOnDay, type AttachTarget } from "@/lib/agenda/summariesModel";
import { useSt } from "@/lib/agenda/summariesI18n";
import { addDays, fmtRange } from "@/lib/agenda/time";
import { Button, Dialog, IconButton, useToast } from "../ui";
import { useSummaryFormat } from "./shared";

export function AttachDialog({ target, onClose, onDone }: { target: AttachTarget; onClose: () => void; onDone?: () => void }) {
  const t = useSt();
  const s = useAgenda();
  const toast = useToast();
  const f = useSummaryFormat();
  const start = attachStartDay(target, f.zone, new Date());
  const [day, setDay] = useState(start);
  const [busy, setBusy] = useState<string | null>(null);
  const list = meetingsOnDay(s.meetings, day, f.zone);

  const file = async (meetingId: string, key: string, title: string) => {
    setBusy(`${meetingId}|${key}`);
    try {
      await summaryActions.attach(target.summaryId, meetingId, key === "" ? null : key);
      toast(t(target.mode === "move" ? "attach.moved" : "attach.filed", { title }));
      onDone?.();
      onClose();
    } catch (e) {
      toast(t(errorKey(e as SummaryError)), { tone: "error" });
      setBusy(null);
    }
  };

  return (
    <Dialog title={t(target.mode === "move" ? "attach.moveTitle" : "attach.title")} onClose={() => !busy && onClose()} footer={<Button variant="ghost" onClick={onClose}>{t("attach.cancel")}</Button>}>
      <div className="flex items-center gap-2" data-attach-day={day}>
        <IconButton label={t("attach.previousDay")} onClick={() => setDay(addDays(day, -1))} data-attach-prev>
          <ChevronLeft className="h-4 w-4" />
        </IconButton>
        <p className="min-w-0 flex-1 text-center text-[0.95rem] font-medium">{f.longDay(day)}</p>
        <IconButton label={t("attach.nextDay")} onClick={() => setDay(addDays(day, 1))} data-attach-next>
          <ChevronRight className="h-4 w-4" />
        </IconButton>
      </div>
      {day !== start && (
        <div className="mt-1 text-center">
          <button type="button" className="text-[0.8rem] text-white/60 underline-offset-2 hover:text-white hover:underline" onClick={() => setDay(start)}>
            {t("attach.summaryDay")}
          </button>
        </div>
      )}
      {list.length === 0 ? (
        <p className="mt-6 mb-4 text-center text-[0.88rem] text-white/55">{t("attach.noMeetings")}</p>
      ) : (
        <ul className="mt-4 space-y-2" data-attach-list>
          {list.map((o) => {
            const current = isCurrentMeeting(target, o);
            const id = `${o.meeting.id}|${o.key}`;
            const cancelled = o.meeting.status === "cancelled";
            return (
              <li key={id} className="flex items-center gap-3 rounded-xl border border-white/[0.08] px-3.5 py-3" data-attach-meeting={o.meeting.id}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.92rem] font-medium">{o.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.78rem] text-white/55">
                    <span>{o.meeting.allDay ? t("attach.allDay") : fmtRange(o.start, o.end, f.lang, f.zone)}</span>
                    {o.meeting.recurrence && (
                      <span className="inline-flex items-center gap-1">
                        <Repeat className="h-3 w-3" aria-hidden />
                        {t("attach.occurrence")}
                      </span>
                    )}
                    {cancelled && <span className="rounded border border-accent/40 px-1.5 text-accent-soft">{t("attach.cancelled")}</span>}
                  </p>
                </div>
                {current ? (
                  <span className="text-[0.78rem] text-white/50">{t("attach.current")}</span>
                ) : (
                  <Button className="h-9 shrink-0" busy={busy === id} disabled={!!busy && busy !== id} onClick={() => file(o.meeting.id, o.key, o.title)} data-attach-file>
                    {t("attach.file")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
