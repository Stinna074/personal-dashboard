"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Briefcase,
  CalendarCheck,
  ChartCandlestick,
  Lock,
  Menu,
  Moon,
  Plus,
  Sun,
  SunMedium,
  Target,
  Wallet,
  X,
} from "lucide-react";
import { NAV_ITEMS } from "./nav-items";
import { logout } from "@/app/login/actions";

const ICONS = {
  sun: SunMedium,
  activity: Activity,
  chart: ChartCandlestick,
  briefcase: Briefcase,
  wallet: Wallet,
  target: Target,
  calendar: CalendarCheck,
};

const iconButton =
  "grid size-10 place-items-center rounded-lg border border-line text-muted transition-colors hover:border-fg/40 hover:text-fg";

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
}

function format() {
  const now = new Date();
  const tz = "Europe/Amsterdam";
  return {
    time: new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(now),
    date: new Intl.DateTimeFormat("nl-NL", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric" }).format(now).replaceAll("/", "-"),
    weekday: new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short" }).format(now),
  };
}

function Clock({ wide }: { wide?: boolean }) {
  const [now, setNow] = useState(format);
  useEffect(() => {
    const id = setInterval(() => setNow(format()), 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className={wide ? "leading-none" : "text-center leading-none"} suppressHydrationWarning>
      <div className={`figure ${wide ? "text-4xl" : "text-xl"}`} suppressHydrationWarning>
        {now.time}
      </div>
      {wide && (
        <div className="label-caps mt-2 text-muted" suppressHydrationWarning>
          {now.weekday} {now.date}
        </div>
      )}
    </div>
  );
}

function ThemeButton({ initial }: { initial: "dark" | "light" }) {
  const [dark, setDark] = useState(initial === "dark");
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    document.cookie = `theme=${next ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <button onClick={toggle} className={iconButton} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Paper (light)" : "Espresso (dark)"}>
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

function openQuickAdd() {
  window.dispatchEvent(new Event("open-quick-add"));
}

function Monogram({ name }: { name: string }) {
  return (
    <div className="bg-brand grid size-11 shrink-0 place-items-center rounded-lg font-serif text-2xl italic leading-none">
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

/**
 * Navigation. Phones get a slim top bar with a slide-out menu. From the md
 * breakpoint on it is a rail on the left; on ultrawide screens (uw) the rail
 * widens and shows labels, because width is plentiful there and height is not.
 */
export function Rail({ name, place, theme }: { name: string; place: string; theme: "dark" | "light" }) {
  const isActive = useIsActive();
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur md:hidden">
        <Monogram name={name} />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate font-serif text-lg">{name}</div>
          <div className="label-caps truncate text-muted">{place}</div>
        </div>
        <Clock />
        <button onClick={openQuickAdd} className="bg-brand grid size-10 place-items-center rounded-lg" aria-label="Quick add">
          <Plus size={20} />
        </button>
        <button className={iconButton} aria-label="Open menu" onClick={() => setOpen(true)}>
          <Menu size={20} />
        </button>
      </header>

      {/* Rail (md and up) */}
      <aside className="sticky top-0 z-30 hidden h-dvh w-[84px] shrink-0 flex-col items-center border-r border-line py-5 md:flex uw:w-64 uw:items-stretch uw:px-6 uw:py-8">
        <div className="flex items-center gap-3">
          <Monogram name={name} />
          <div className="hidden min-w-0 leading-tight uw:block">
            <div className="truncate font-serif text-xl">{name}</div>
            <div className="label-caps truncate text-muted">{place}</div>
          </div>
        </div>

        <div className="my-6 hidden border-t border-line uw:block" />

        <nav className="mt-6 flex flex-col gap-1 uw:mt-0">
          {NAV_ITEMS.map((item, i) => {
            const Icon = ICONS[item.icon];
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={`flex items-center gap-3 rounded-lg p-3 transition-colors uw:px-3 uw:py-2.5 ${
                  active ? "bg-brand" : "text-muted hover:bg-card-hover hover:text-fg"
                }`}
              >
                <Icon size={19} strokeWidth={1.7} />
                <span className="hidden flex-1 text-[15px] uw:inline">{item.label}</span>
                <span className={`label-caps hidden uw:inline ${active ? "opacity-60" : "opacity-40"}`}>{String(i + 1).padStart(2, "0")}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col items-center gap-3 uw:items-stretch">
          <button
            onClick={openQuickAdd}
            className="bg-brand flex size-11 items-center justify-center gap-2 rounded-lg uw:h-11 uw:w-full"
            aria-label="Quick add (Ctrl+K)"
            title="Quick add (Ctrl+K)"
          >
            <Plus size={19} />
            <span className="hidden text-sm font-medium uw:inline">Quick add</span>
            <kbd className="label-caps hidden opacity-60 uw:inline">Ctrl K</kbd>
          </button>
          <div className="flex flex-col items-center gap-2 uw:flex-row">
            <ThemeButton initial={theme} />
            <form action={logout}>
              <button className={iconButton} aria-label="Lock dashboard" title="Lock">
                <Lock size={17} />
              </button>
            </form>
          </div>
          <div className="mt-3 border-t border-line pt-4">
            <div className="uw:hidden">
              <Clock />
            </div>
            <div className="hidden uw:block">
              <Clock wide />
            </div>
          </div>
        </div>
      </aside>

      {/* Phone menu */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-[#1e120b]/55" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 right-0 flex w-72 flex-col gap-6 border-l border-line bg-bg p-5">
            <div className="flex items-center justify-between">
              <span className="label-caps text-muted">Menu</span>
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-muted hover:bg-card-hover">
                <X size={20} />
              </button>
            </div>
            <nav className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = ICONS[item.icon];
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${active ? "bg-brand" : "text-muted hover:bg-card-hover hover:text-fg"}`}
                  >
                    <Icon size={18} /> {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto flex items-center gap-2 border-t border-line pt-4">
              <ThemeButton initial={theme} />
              <form action={logout}>
                <button className={iconButton} aria-label="Lock dashboard">
                  <Lock size={17} />
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
