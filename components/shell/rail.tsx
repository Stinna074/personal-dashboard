"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Briefcase,
  CalendarCheck,
  ChartCandlestick,
  ChartPie,
  Share2,
  Lock,
  Menu,
  Moon,
  Plus,
  Sparkles,
  Sun,
  SunMedium,
  Target,
  Wallet,
  X,
  DatabaseBackup,
  CalendarDays,
  Search,
  Settings,
} from "lucide-react";
import { NAV_GROUPS, type Badges } from "./nav-items";
import { logout } from "@/app/login/actions";

const ICONS = {
  week: CalendarDays,
  sun: SunMedium,
  activity: Activity,
  chart: ChartCandlestick,
  briefcase: Briefcase,
  wallet: Wallet,
  target: Target,
  calendar: CalendarCheck,
  pie: ChartPie,
  social: Share2,
};

const iconButton = "grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-card-hover hover:text-fg";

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
    weekday: new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "long" }).format(now),
  };
}

function Clock() {
  const [now, setNow] = useState(format);
  useEffect(() => {
    const id = setInterval(() => setNow(format()), 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="min-w-0 leading-tight" suppressHydrationWarning>
      <div className="figure text-lg" suppressHydrationWarning>
        {now.time}
      </div>
      <div className="truncate text-xs text-muted" suppressHydrationWarning>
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
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

const openQuickAdd = () => window.dispatchEvent(new Event("open-quick-add"));
const openAssistant = () => window.dispatchEvent(new Event("open-assistant"));
const openSearch = () => window.dispatchEvent(new Event("open-search"));

function Brand({ name, place, compact }: { name: string; place: string; compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="bg-brand grid size-10 shrink-0 place-items-center rounded-xl text-lg font-semibold">
        <span className="accent-serif text-xl">{name.charAt(0).toUpperCase()}</span>
      </div>
      <div className={`min-w-0 leading-tight ${compact ? "hidden lg:block" : ""}`}>
        <div className="truncate font-semibold">{name}</div>
        <div className="truncate text-xs text-muted">{place} · dashboard</div>
      </div>
    </div>
  );
}

function NavList({ badges, compact, onNavigate }: { badges: Badges; compact?: boolean; onNavigate?: () => void }) {
  const isActive = useIsActive();
  return (
    <nav className="flex flex-col gap-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <div className={`mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-muted/80 ${compact ? "hidden lg:block" : ""}`}>{group.label}</div>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isActive(item.href);
              const count = item.badge ? badges[item.badge] : undefined;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={item.label}
                    onClick={onNavigate}
                    className={`relative flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors ${
                      compact ? "justify-center lg:justify-start" : ""
                    } ${active ? "bg-brand card-shadow font-medium" : "text-fg/80 hover:bg-card-hover hover:text-fg"}`}
                  >
                    <Icon size={17} strokeWidth={1.8} className="shrink-0" />
                    <span className={`flex-1 truncate ${compact ? "hidden lg:inline" : ""}`}>{item.label}</span>
                    {!!count && (
                      <span
                        className={`grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold leading-5 ${
                          active ? "bg-on-ink/20" : "bg-accent text-white dark:text-[#3b2418]"
                        } ${compact ? "absolute -right-1 -top-1 lg:static" : ""}`}
                      >
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * Floating glass sidebar. Phones: top bar with a slide-out menu.
 * md: icons only. lg and up: full width with labels, group titles and badges.
 */
export function Rail({ name, place, theme, badges }: { name: string; place: string; theme: "dark" | "light"; badges: Badges }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Phone top bar */}
      <header className="glass sticky top-0 z-30 flex items-center gap-3 rounded-none border-x-0 border-t-0 px-4 py-3 md:hidden">
        <Brand name={name} place={place} />
        <div className="ml-auto flex items-center gap-1">
          <button onClick={openSearch} className={iconButton} aria-label="Search">
            <Search size={18} />
          </button>
          <button onClick={openAssistant} className={iconButton} aria-label="Ask Claude">
            <Sparkles size={18} />
          </button>
          <button onClick={openQuickAdd} className="bg-brand grid size-9 place-items-center rounded-full" aria-label="Quick add">
            <Plus size={18} />
          </button>
          <button className={iconButton} aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu size={20} />
          </button>
        </div>
      </header>

      {/* Sidebar (md and up) */}
      <div className="sticky top-0 z-30 hidden h-dvh shrink-0 p-3 md:block md:w-[92px] lg:w-[264px] uw:w-[288px] uw:p-4">
        <aside className="glass card-shadow flex h-full flex-col gap-5 rounded-3xl p-3 lg:p-4">
          <Brand name={name} place={place} compact />

          <button
            onClick={openAssistant}
            className="flex items-center gap-2.5 rounded-full bg-card-hover px-3 py-2 text-sm text-muted transition-colors hover:text-fg max-lg:justify-center"
            title="Ask Claude (Ctrl+J)"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#c9a27e] to-[#a8441e] text-white">
              <Sparkles size={13} />
            </span>
            <span className="hidden flex-1 truncate text-left lg:inline">Ask Claude…</span>
            <kbd className="hidden rounded-md border border-line px-1.5 text-[10px] font-medium lg:inline">Ctrl J</kbd>
          </button>

          <button
            onClick={openSearch}
            className="-mt-3 flex items-center gap-2.5 rounded-full px-3 py-2 text-sm text-muted transition-colors hover:bg-card-hover hover:text-fg max-lg:justify-center"
            title="Search (Ctrl+/)"
          >
            <Search size={16} className="shrink-0" />
            <span className="hidden flex-1 truncate text-left lg:inline">Search…</span>
            <kbd className="hidden rounded-md border border-line px-1.5 text-[10px] font-medium lg:inline">Ctrl /</kbd>
          </button>

          <div className="-mx-1 flex-1 overflow-y-auto px-1">
            <NavList badges={badges} compact />
          </div>

          <button
            onClick={openQuickAdd}
            className="bg-brand flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-medium"
            title="Quick add (Ctrl+K)"
          >
            <Plus size={17} />
            <span className="hidden lg:inline">Quick add</span>
            <kbd className="hidden text-[10px] opacity-60 lg:inline">Ctrl K</kbd>
          </button>

          <div className="flex items-center gap-2 border-t border-line pt-3 max-lg:flex-col">
            <div className="hidden flex-1 lg:block">
              <Clock />
            </div>
            <ThemeButton initial={theme} />
            <Link href="/settings" className={iconButton} aria-label="Settings" title="Settings">
              <Settings size={16} />
            </Link>
            <a href="/api/backup" download className={iconButton} aria-label="Download backup" title="Download backup">
              <DatabaseBackup size={16} />
            </a>
            <form action={logout}>
              <button className={iconButton} aria-label="Lock dashboard" title="Lock">
                <Lock size={16} />
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* Phone menu */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-[#1e120b]/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-2 right-2 flex w-72 flex-col gap-5 rounded-3xl border border-line bg-bg p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <Clock />
              <button aria-label="Close menu" onClick={() => setOpen(false)} className={iconButton}>
                <X size={18} />
              </button>
            </div>
            <NavList badges={badges} onNavigate={() => setOpen(false)} />
            <div className="mt-auto flex items-center gap-2 border-t border-line pt-3">
              <ThemeButton initial={theme} />
              <Link href="/settings" onClick={() => setOpen(false)} className={iconButton} aria-label="Settings">
                <Settings size={16} />
              </Link>
              <a href="/api/backup" download className={iconButton} aria-label="Download backup">
                <DatabaseBackup size={16} />
              </a>
              <form action={logout}>
                <button className={iconButton} aria-label="Lock dashboard">
                  <Lock size={16} />
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
