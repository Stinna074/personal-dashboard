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
  "grid size-10 place-items-center rounded-xl border border-line bg-card text-muted transition-colors hover:bg-card-hover hover:text-fg";

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
}

function Clock() {
  const format = () => {
    const now = new Date();
    return {
      time: new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hour12: false }).format(now),
      date: new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "2-digit", month: "2-digit", year: "numeric" })
        .format(now)
        .replaceAll("/", "-"),
      weekday: new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", weekday: "long" }).format(now),
    };
  };
  const [now, setNow] = useState(format);
  useEffect(() => {
    const id = setInterval(() => setNow(format()), 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="text-right leading-tight" suppressHydrationWarning>
      <div className="text-xl font-semibold tabular-nums" suppressHydrationWarning>
        {now.time}
      </div>
      <div className="text-xs text-muted" suppressHydrationWarning>
        {now.weekday} {now.date}
      </div>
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
    <button onClick={toggle} className={iconButton} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

function openQuickAdd() {
  window.dispatchEvent(new Event("open-quick-add"));
}

export function TopBar({ name, subtitle, theme }: { name: string; subtitle: string; theme: "dark" | "light" }) {
  const isActive = useIsActive();
  const [open, setOpen] = useState(false);

  const profile = (
    <div className="flex min-w-0 items-center gap-3">
      <div className="bg-brand grid size-11 shrink-0 place-items-center rounded-full text-lg font-semibold ring-2 ring-white/10">
        {name.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 leading-tight">
        <div className="truncate font-semibold">{name}</div>
        <div className="truncate text-xs text-muted">{subtitle}</div>
      </div>
    </div>
  );

  return (
    <>
      <header className="card-shadow sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-4 py-3 md:px-6">
          {profile}

          {/* Icon navigation (desktop) */}
          <nav className="mx-auto hidden items-center gap-1.5 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    active ? "bg-brand font-medium shadow-lg shadow-indigo-500/30" : "text-muted hover:bg-card-hover hover:text-fg"
                  }`}
                >
                  <Icon size={18} strokeWidth={1.9} />
                  <span className={active ? "" : "hidden xl:inline"}>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <div className="mr-2 hidden sm:block">
              <Clock />
            </div>
            <button onClick={openQuickAdd} className="bg-brand grid size-10 place-items-center rounded-xl shadow-lg shadow-indigo-500/30" aria-label="Quick add (Ctrl+K)" title="Quick add (Ctrl+K)">
              <Plus size={20} />
            </button>
            <div className="hidden items-center gap-2 md:flex">
              <ThemeButton initial={theme} />
              <form action={logout}>
                <button className={iconButton} aria-label="Lock dashboard" title="Lock">
                  <Lock size={18} />
                </button>
              </form>
            </div>
            <button className={`${iconButton} md:hidden`} aria-label="Open menu" onClick={() => setOpen(true)}>
              <Menu size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 right-0 flex w-72 flex-col gap-6 bg-card p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              {profile}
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
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${active ? "bg-brand font-medium" : "text-muted hover:bg-card-hover hover:text-fg"}`}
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
                  <Lock size={18} />
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
