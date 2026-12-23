"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bot, CalendarClock, CalendarDays, ChartColumn, CircleAlert, CircleUser, Ellipsis, FileText, House, Info, LayoutDashboard, ListChecks, MessageSquareText, NotebookPen, Sunrise, WifiOff, X } from "lucide-react";
import { LanguageSwitch } from "@/components/layout/LanguageSwitch";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AppMark, Logo } from "@/components/ui/Logo";
import { useNow, useOnline } from "@/lib/agenda/hooks";
import { useA } from "@/lib/agenda/i18n";
import { LIVE, MATTERS_ENABLED } from "@/lib/agenda/config";
import { effectivePlan } from "@/lib/agenda/plans";
import { reportUsage, useAgenda } from "@/lib/agenda/store";
import { bindSummariesUser, loadSummaryStatus, summariesAvailable, useSummaries } from "@/lib/agenda/summaries";
import { useHref } from "@/lib/language";
import { splitPath } from "@/lib/routes";
import { InstallAppButton, UpdateBanner } from "./DesktopApp";
import { AlertsBar } from "./MeetingAlerts";
import { Onboarding } from "./Onboarding";
import { Spinner } from "./ui";

const ALL_NAV = [
  { key: "dashboard", path: "/app", Icon: LayoutDashboard, tab: true },
  { key: "today", path: "/app/today", Icon: Sunrise, tab: false },
  { key: "agenda", path: "/app/meetings", Icon: CalendarClock, tab: true },
  { key: "calendar", path: "/app/calendar", Icon: CalendarDays, tab: true },
  { key: "tasks", path: "/app/tasks", Icon: ListChecks, tab: true },
  { key: "chat", path: "/app/chat", Icon: MessageSquareText, tab: false },
  { key: "notes", path: "/app/notes", Icon: NotebookPen, tab: false },
  { key: "insights", path: "/app/insights", Icon: ChartColumn, tab: false },
  { key: "summaries", path: "/app/summaries", Icon: FileText, tab: false },
  { key: "assistant", path: "/app/assistant", Icon: Bot, tab: true },
  { key: "account", path: "/app/account", Icon: CircleUser, tab: false },
] as const;

// the AI executive assistant only in builds where it is switched on (NEXT_PUBLIC_MATTERS_ENABLED)
const NAV = ALL_NAV.filter((n) => n.key !== "assistant" || (MATTERS_ENABLED && LIVE));
/** The phone's tab bar: the everyday screens, then More for the rest. */
const TABS = NAV.filter((n) => n.tab);
type NavItem = (typeof NAV)[number];

const BANNER_KEY = "mg-agenda-banner-closed";

function DemoBanner() {
  const a = useA();
  // closed for the rest of this visit
  const [closed, setClosed] = useState(() => {
    try {
      return sessionStorage.getItem(BANNER_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (closed) return null;
  return (
    <div className="flex items-start gap-3 border-b border-warm/20 bg-warm/[0.07] px-4 py-2.5 text-[0.8rem] text-white/75 lg:px-8">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-warm" aria-hidden />
      <p className="flex-1">{a.demo.banner}</p>
      <button
        type="button"
        aria-label={a.toast.dismiss}
        className="text-white/45 hover:text-white"
        onClick={() => {
          setClosed(true);
          try {
            sessionStorage.setItem(BANNER_KEY, "1");
          } catch {}
        }}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function OfflineBanner() {
  const a = useA();
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="flex items-center gap-3 border-b border-accent/30 bg-accent/10 px-4 py-2.5 text-[0.82rem] text-white/85 lg:px-8">
      <WifiOff className="h-4 w-4 shrink-0 text-accent-soft" aria-hidden />
      {a.offline}
    </div>
  );
}

function LoadFailedBanner() {
  const a = useA();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-accent/30 bg-accent/10 px-4 py-2.5 text-[0.82rem] text-white/85 lg:px-8">
      <CircleAlert className="h-4 w-4 shrink-0 text-accent-soft" aria-hidden />
      <span className="flex-1">{a.errors.load}</span>
      <button type="button" className="font-semibold text-accent-soft hover:underline" onClick={() => window.location.reload()}>
        {a.common.retry}
      </button>
    </div>
  );
}

/** Language and theme buttons, shared by every agenda page. */
function Controls() {
  return (
    <div className="flex items-center gap-1.5">
      <LanguageSwitch />
      <ThemeToggle />
    </div>
  );
}

/**
 * The signed-in layout: side menu on a computer, tab bar on a phone. Sends
 * visitors who are not signed in to the sign-in page.
 */
export function AgendaFrame({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  const a = useA();
  const s = useAgenda();
  const href = useHref();
  const router = useRouter();
  const { path } = splitPath(usePathname());
  const now = useNow();

  useEffect(() => {
    if (s.ready && !s.user) router.replace(href("/app/sign-in"));
  }, [s.ready, s.user, router, href]);

  // usage statistics, once a day at most and only while they are on (src/lib/agenda/usageStats.ts)
  const uid = s.ready ? s.user?.uid : undefined;
  useEffect(() => {
    if (uid) reportUsage();
  }, [uid]);

  // meeting summaries (W2): the menu shows them only for an account that has them. A layout
  // effect, so the account is set before any page's own effects ask for summaries
  const summaries = useSummaries();
  useLayoutEffect(() => {
    if (!s.ready) return;
    bindSummariesUser(uid ?? null);
    if (uid) loadSummaryStatus().catch(() => {});
  }, [s.ready, uid]);
  const nav = NAV.filter((n) => n.key !== "summaries" || summariesAvailable(summaries.status) || path === n.path);
  const waiting = summariesAvailable(summaries.status) ? (summaries.status?.inboxCount ?? 0) : 0;

  if (!s.ready || !s.user) return <Spinner label={a.loading} />;

  const plan = a.account.plans[effectivePlan(s.entitlement, now)];

  return (
    <div className="min-h-dvh lg:pl-[244px]">
      {/* side menu (computer) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[244px] flex-col border-r border-white/[0.07] bg-bar px-3 py-5 lg:flex">
        <Link href={href("/app")} className="px-3" aria-label={a.nav.dashboard}>
          <Logo />
        </Link>
        <nav aria-label={a.nav.main} className="mt-8">
          <ul className="space-y-1">
            {nav.map(({ key, path: to, Icon }) => {
              const active = path === to;
              return (
                <li key={key}>
                  <Link
                    href={href(to)}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[0.9rem] transition-colors ${
                      active ? "bg-white/[0.08] font-medium text-white" : "text-white/65 hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden />
                    <span className="flex-1">{a.nav[key]}</span>
                    {key === "summaries" && waiting > 0 && <NavCount count={waiting} />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto px-1">
          <InstallAppButton />
          <Link href={href("/app/account")} className="flex items-center gap-3 rounded-xl border border-white/[0.07] p-3 hover:border-white/15">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[0.85rem] font-semibold">
              {s.user.name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[0.85rem] font-medium">{s.user.name}</span>
              <span className="block truncate text-[0.75rem] text-white/50">
                {plan}
              </span>
            </span>
          </Link>
        </div>
      </aside>

      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-ink-950/85 backdrop-blur-xl">
        <div className="flex h-14 items-center gap-3 px-4 lg:h-16 lg:px-8">
          <Link href={href("/app")} className="lg:hidden" aria-label={a.nav.dashboard}>
            <AppMark className="h-7 w-7" sizes="56px" />
          </Link>
          <h1 className="min-w-0 flex-1 truncate text-[1.05rem] font-semibold tracking-[-0.01em] lg:text-[1.2rem]">{title}</h1>
          {!LIVE && (
            <span className="hidden rounded-full border border-warm/40 px-2 py-0.5 text-[0.68rem] font-semibold tracking-wide text-warm uppercase sm:inline">
              {a.demo.badge}
            </span>
          )}
          {actions}
          {/* back to the website: the label on a computer or tablet, the house alone on a phone */}
          <a
            href={href("/")}
            aria-label={a.nav.site}
            title={a.nav.site}
            className="inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 text-[0.8rem] font-medium text-white/85 transition-colors hover:border-white/25 hover:bg-white/[0.09] hover:text-white max-sm:w-8 max-sm:px-0"
          >
            <House className="h-4 w-4" aria-hidden />
            <span className="max-sm:hidden">{a.nav.site}</span>
          </a>
          <Controls />
        </div>
      </header>
      {!LIVE && <DemoBanner />}
      <OfflineBanner />
      <UpdateBanner />
      {s.loadFailed && <LoadFailedBanner />}
      <AlertsBar />
      <Onboarding />

      <main id="main" className="px-4 pt-4 pb-28 lg:px-8 lg:pb-10">
        {children}
      </main>

      {/* tab bar (phone) */}
      <nav
        aria-label={a.nav.main}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-bar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        {/* six tabs (with the assistant) are about 53px each on a 320px phone: smaller labels there, and a label never leaves its own tab */}
        <ul className={`grid ${TABS.length + 1 > 5 ? "grid-cols-6" : "grid-cols-5"}`}>
          {TABS.map(({ key, path: to, Icon }) => {
            const active = path === to;
            return (
              <li key={key} className="min-w-0">
                <Link
                  href={href(to)}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 ${TABS.length + 1 > 5 ? "text-[0.66rem] tracking-[-0.01em] max-[359px]:text-[0.6rem]" : "text-[0.72rem]"} ${active ? "text-white" : "text-white/50"}`}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden />
                  <span className="block max-w-full truncate">{a.nav[key]}</span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0">
            <MoreTab path={path} small={TABS.length + 1 > 5} more={nav.filter((n) => !n.tab)} waiting={waiting} />
          </li>
        </ul>
      </nav>
    </div>
  );
}

/** The last tab on a phone: a small menu with the screens that have no tab of their own. */
function NavCount({ count }: { count: number }) {
  return (
    <span data-summaries-waiting className="min-w-5 rounded-full bg-accent px-1.5 text-center text-[0.7rem] leading-5 font-semibold text-[#fff] tabular-nums">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function MoreTab({ path, small, more, waiting }: { path: string; small: boolean; more: NavItem[]; waiting: number }) {
  const a = useA();
  const href = useHref();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const active = more.some((n) => n.path === path);
  // a click outside or Esc closes it
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        data-more-tab
        onClick={() => setOpen((v) => !v)}
        className={`flex h-16 w-full min-w-0 flex-col items-center justify-center gap-1 px-0.5 ${small ? "text-[0.66rem] tracking-[-0.01em] max-[359px]:text-[0.6rem]" : "text-[0.72rem]"} ${active || open ? "text-white" : "text-white/50"}`}
      >
        <span className="relative">
          <Ellipsis className="h-5 w-5 shrink-0" aria-hidden />
          {waiting > 0 && <span aria-hidden className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-accent" />}
        </span>
        <span className="block max-w-full truncate">{a.nav.more}</span>
      </button>
      {open && (
        <ul role="menu" className="absolute right-2 bottom-[68px] w-52 overflow-hidden rounded-xl border border-white/10 bg-panel py-1 shadow-[0_18px_50px_rgba(0,0,0,0.5)]">
          {more.map(({ key, path: to, Icon }) => (
            <li key={key} role="none">
              <Link
                role="menuitem"
                href={href(to)}
                aria-current={path === to ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`flex h-11 items-center gap-3 px-4 text-[0.9rem] ${path === to ? "bg-white/[0.08] font-medium text-white" : "text-white/80 hover:bg-white/[0.05]"}`}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden />
                <span className="flex-1">{a.nav[key]}</span>
                {key === "summaries" && waiting > 0 && <NavCount count={waiting} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Pages without the menu (sign in, guest invitation): logo, language and theme only. */
export function BareFrame({ children, logoHref }: { children: ReactNode; logoHref: string }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-16 items-center justify-between px-4 sm:px-8">
        <Link href={logoHref}>
          <Logo />
        </Link>
        <Controls />
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:pt-0">
        {children}
      </main>
    </div>
  );
}
