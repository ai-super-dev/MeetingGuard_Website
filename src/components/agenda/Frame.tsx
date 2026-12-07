"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Bot, CalendarClock, CalendarDays, CircleAlert, CircleUser, House, Info, LayoutDashboard, ListChecks, Smartphone, WifiOff, X } from "lucide-react";
import { LanguageSwitch } from "@/components/layout/LanguageSwitch";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AppMark, Logo } from "@/components/ui/Logo";
import { StoreBadges } from "@/components/ui/StoreBadges";
import { useNow, useOnline } from "@/lib/agenda/hooks";
import { useA } from "@/lib/agenda/i18n";
import { LIVE, MATTERS_ENABLED } from "@/lib/agenda/config";
import { effectivePlan } from "@/lib/agenda/plans";
import { leaveRefused, useAgenda, type RefusedAccount } from "@/lib/agenda/store";
import { useHref } from "@/lib/language";
import { splitPath } from "@/lib/routes";
import { InstallAppButton, UpdateBanner } from "./DesktopApp";
import { AlertsBar } from "./MeetingAlerts";
import { Button, Dialog, Spinner } from "./ui";

const ALL_NAV = [
  { key: "dashboard", path: "/app", Icon: LayoutDashboard },
  { key: "agenda", path: "/app/meetings", Icon: CalendarClock },
  { key: "calendar", path: "/app/calendar", Icon: CalendarDays },
  { key: "tasks", path: "/app/tasks", Icon: ListChecks },
  { key: "assistant", path: "/app/assistant", Icon: Bot },
  { key: "account", path: "/app/account", Icon: CircleUser },
] as const;

// the AI executive assistant only in builds where it is switched on (NEXT_PUBLIC_MATTERS_ENABLED)
const NAV = ALL_NAV.filter((n) => n.key !== "assistant" || (MATTERS_ENABLED && LIVE));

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

/**
 * Shown over the blurred, empty agenda after a sign-in to an account the app
 * was never used with: the website only signs in, accounts are made in the app.
 * Any way of closing it goes back to the sign-in page.
 */
function RefusedDialog({ who }: { who: RefusedAccount }) {
  const a = useA();
  const r = a.signIn.refused;
  const labelId = useId();
  const initial = (who.name || who.email).trim().charAt(0).toUpperCase();
  return (
    <Dialog
      plain
      labelId={labelId}
      title={r.title}
      onClose={leaveRefused}
      size="sm"
      // strong enough that the agenda behind is only a hint
      backdrop="backdrop:bg-ink-950/45 backdrop:backdrop-blur-[10px]"
    >
      {/* the app, with a soft glow of its blue */}
      <div className="relative px-6 pt-9 text-center sm:px-8">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(79,141,249,0.24),transparent)]" />
        <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/[0.06] shadow-[0_12px_32px_rgba(37,99,235,0.28)] ring-1 ring-white/10">
          {/* the picture has a clear margin around the shield, so it is scaled up (from its centre) to fill the tile */}
          <AppMark className="h-16 w-16 scale-[1.25]" sizes="160px" />
        </span>
        <span className="relative mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#4f8df9]/30 bg-[#4f8df9]/10 px-2.5 py-1 text-[0.72rem] font-semibold text-[color:color-mix(in_srgb,#4f8df9_70%,var(--color-white))]">
          <Smartphone className="h-3.5 w-3.5" aria-hidden />
          {r.eyebrow}
        </span>
        <h2 id={labelId} className="relative mt-3 text-[1.35rem] leading-snug font-semibold tracking-[-0.015em] text-balance">
          {r.title}
        </h2>
        <p className="relative mx-auto mt-2 max-w-[340px] text-[0.88rem] leading-relaxed text-white/60">{r.lead}</p>
      </div>

      {/* what to do, in order */}
      <ol className="mx-6 mt-6 space-y-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 sm:mx-8">
        <RefusedStep n={1} text={r.step1}>
          <StoreBadges className="mt-2.5 gap-2!" height={34} />
        </RefusedStep>
        <RefusedStep n={2} text={r.step2}>
          {who.email && (
            <span className="mt-2 inline-flex max-w-full items-center gap-2 rounded-full bg-white/[0.06] py-1 pr-3 pl-1 text-[0.8rem] text-white/80 ring-1 ring-white/[0.08]">
              <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#4f8df9,#2563eb)] text-[0.7rem] font-semibold text-[#fff]">
                {initial}
              </span>
              <span className="truncate">{who.email}</span>
            </span>
          )}
        </RefusedStep>
        <RefusedStep n={3} text={r.step3} />
      </ol>

      <div className="px-6 pt-5 pb-6 sm:px-8">
        <Button variant="primary" onClick={leaveRefused} className="h-11 w-full" data-autofocus>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {r.back}
        </Button>
      </div>
    </Dialog>
  );
}

function RefusedStep({ n, text, children }: { n: number; text: string; children?: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#4f8df9]/15 text-[0.75rem] font-semibold text-[color:color-mix(in_srgb,#4f8df9_75%,var(--color-white))]">
        {n}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[0.88rem] leading-snug font-medium text-white/90">{text}</p>
        {children}
      </div>
    </li>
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

  // a refused sign-in always shows the (empty, blurred) dashboard
  useEffect(() => {
    if (s.blocked && path !== "/app") router.replace(href("/app"));
  }, [s.blocked, path, router, href]);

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
            {NAV.map(({ key, path: to, Icon }) => {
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
                    {a.nav[key]}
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
      {!s.blocked && <AlertsBar />}

      <main id="main" className="px-4 pt-4 pb-28 lg:px-8 lg:pb-10">
        {children}
      </main>

      {/* tab bar (phone) */}
      <nav
        aria-label={a.nav.main}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-bar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        {/* six tabs (with the assistant) are about 53px each on a 320px phone: smaller labels there, and a label never leaves its own tab */}
        <ul className={`grid ${NAV.length > 5 ? "grid-cols-6" : "grid-cols-5"}`}>
          {NAV.map(({ key, path: to, Icon }) => {
            const active = path === to;
            return (
              <li key={key} className="min-w-0">
                <Link
                  href={href(to)}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 ${NAV.length > 5 ? "text-[0.66rem] tracking-[-0.01em] max-[359px]:text-[0.6rem]" : "text-[0.72rem]"} ${active ? "text-white" : "text-white/50"}`}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden />
                  <span className="block max-w-full truncate">{a.nav[key]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {s.blocked && <RefusedDialog who={s.blocked} />}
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
