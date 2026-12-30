"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { serverSync } from "@/lib/agenda/serverSync";
import { useAgenda } from "@/lib/agenda/store";
import { splitPath } from "@/lib/routes";

/** Quick tab switches send one call, not one per switch. */
const MIN_GAP_MS = 60_000;
let lastSent = 0;

/**
 * Dusko (Dec 29): when the web app is opened, and when the user comes back to its tab, the server
 * is told with syncConnect { op: 'status', opened: true }, so it checks Google Tasks at once (the
 * phone does the same at session start and when it returns to the foreground). Never from a
 * hidden tab: a tab opened in the background sends when it is first shown. Signed-in pages only.
 */
export function SyncOpened() {
  const { path } = splitPath(usePathname());
  const uid = useAgenda().user?.uid ?? null;
  const skip = path === "/app/sign-in" || path === "/app/invite";

  useEffect(() => {
    if (!uid || skip) return;
    const send = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastSent < MIN_GAP_MS) return;
      lastSent = Date.now();
      void serverSync.opened();
    };
    send();
    const onVisible = () => {
      if (document.visibilityState === "visible") send();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [uid, skip]);

  return null;
}
