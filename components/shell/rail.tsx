"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
  Contact,
  NotebookPen,
  FileClock,
  BookOpen,
  Keyboard,
} from "lucide-react";
import { visibleGroups, type Badges } from "./nav-items";
import { TIME_ZONE } from "@/lib/dates";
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
  people: Contact,
  notes: NotebookPen,
  admin: FileClock,
  reading: BookOpen,
};

const iconButton = "grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-card-hover hover:text-fg";
/** Smaller round button for the sidebar footer, so five fit next to the clock. */
const footButton = "grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-card-hover hover:text-fg";

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
}

function format() {
  const now = new Date();
  const tz = TIME_ZONE;
  return {
    time: new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(now),
    date: new Intl.DateTimeFormat("nl-NL", { timeZone: tz, day: "2-digit", month: "2-digit" }).format(now).replaceAll("/", "-"),
    weekday: new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short" }).format(now),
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

function ThemeButton({ initial, className = iconButton }: { initial: "dark" | "light"; className?: string }) {
  const [dark, setDark] = useState(initial === "dark");
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    document.cookie = `theme=${next ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <button onClick={toggle} className={className} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

const openQuickAdd = () => window.dispatchEvent(new Event("open-quick-add"));
const openAssistant = () => window.dispatchEvent(new Event("open-assistant"));
const openSearch = () => window.dispatchEvent(new Event("open-search"));
const openShortcuts = () => window.dispatchEvent(new Event("open-shortcuts"));

function Brand({ name, place, compact }: { name: string; place: string; compact?: boolean }) {
  const title = name || "My dashboard";
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="bg-brand grid size-10 shrink-0 place-items-center rounded-xl text-lg font-semibold" aria-hidden>
        <span className="display text-xl">{title.charAt(0).toUpperCase()}</span>
      </div>
      <div className={`min-w-0 leading-tight ${compact ? "hidden lg:block" : ""}`}>
        <div className="display truncate text-base">{title}</div>
        {place && <div className="truncate text-xs text-muted">{place}</div>}
      </div>
    </div>
  );
}

function NavList({ badges, off, compact, onNavigate }: { badges: Badges; off: string[]; compact?: boolean; onNavigate?: () => void }) {
  const isActive = useIsActive();
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  // On short screens the menu scrolls: keep the page you are on in view.
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [pathname]);
  return (
    <nav ref={ref} aria-label="Main menu" className="flex flex-col gap-3">
      {visibleGroups(off).map((group) => (
        <div key={group.label}>
          <div className={`label-text mb-0.5 px-3 ${compact ? "hidden lg:block" : ""}`}>{group.label}</div>
          <ul className="flex flex-col gap-px">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isActive(item.href);
              const count = item.badge ? badges[item.badge] : undefined;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={item.label}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    className={`relative flex items-center gap-3 rounded-full px-3 py-1.5 text-sm transition-colors ${
                      compact ? "justify-center lg:justify-start" : ""
                    } ${active ? "bg-brand card-shadow font-medium" : "text-fg/80 hover:bg-card-hover hover:text-fg"}`}
                  >
                    <Icon size={17} strokeWidth={1.8} className="shrink-0" />
                    <span className={`flex-1 truncate ${compact ? "hidden lg:inline" : ""}`}>{item.label}</span>
                    {!!count && (
                      <span
                        className={`grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold leading-5 ${
                          active ? "bg-on-ink/20" : "bg-accent text-on-ink"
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
export function Rail({ name, place, theme, badges, off }: { name: string; place: string; theme: "dark" | "light"; badges: Badges; off: string[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Phone top bar */}
      <header className="glass sticky top-0 z-30 flex items-center gap-3 rounded-none border-x-0 border-t-0 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:hidden">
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
        <aside className="glass card-shadow flex h-full flex-col gap-4 rounded-3xl p-3 lg:p-4">
          <Brand name={name} place={place} compact />

          {/* Ask Claude and search share one row, so the menu below has room on laptop screens. */}
          <div className="flex gap-1.5 max-lg:flex-col">
            <button
              onClick={openAssistant}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-card-hover px-3 py-2 text-sm text-muted transition-colors hover:text-fg max-lg:justify-center"
              title="Ask Claude (Ctrl+J)"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-on-ink">
                <Sparkles size={13} />
              </span>
              <span className="hidden flex-1 truncate text-left lg:inline">Ask Claude…</span>
            </button>
            <button
              onClick={openSearch}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-card-hover text-muted transition-colors hover:text-fg max-lg:w-full"
              aria-label="Search"
              title="Search everything (Ctrl+/)"
            >
              <Search size={16} />
            </button>
          </div>

          {/* Scrolls on short screens; the faded bottom edge shows there is more. */}
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-5 [mask-image:linear-gradient(to_bottom,black_calc(100%-1.25rem),transparent)]">
            <NavList badges={badges} off={off} compact />
          </div>

          <button
            onClick={openQuickAdd}
            className="bg-brand -mt-3 flex items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-medium"
            title="Quick add (Ctrl+K)"
          >
            <Plus size={17} />
            <span className="hidden lg:inline">Quick add</span>
            <kbd className="hidden text-xs opacity-70 lg:inline">Ctrl K</kbd>
          </button>

          <div className="flex items-center border-t border-line pt-3 max-lg:flex-col max-lg:gap-1">
            <div className="hidden min-w-0 flex-1 pr-1 lg:block">
              <Clock />
            </div>
            <ThemeButton initial={theme} className={footButton} />
            <Link href="/settings" className={footButton} aria-label="Settings" title="Settings">
              <Settings size={16} />
            </Link>
            <button onClick={openShortcuts} className={footButton} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">
              <Keyboard size={16} />
            </button>
            <a href="/api/backup" download className={footButton} aria-label="Download backup" title="Download backup">
              <DatabaseBackup size={16} />
            </a>
            <form action={logout}>
              <button className={footButton} aria-label="Lock dashboard" title="Lock">
                <Lock size={16} />
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* Phone menu */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-scrim" onClick={() => setOpen(false)} />
          <aside className="absolute bottom-2 right-2 top-[max(0.5rem,env(safe-area-inset-top))] flex w-72 flex-col gap-5 rounded-3xl border border-line bg-bg p-4 card-shadow">
            <div className="flex items-center justify-between">
              <Clock />
              <button aria-label="Close menu" onClick={() => setOpen(false)} className={iconButton}>
                <X size={18} />
              </button>
            </div>
            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
              <NavList badges={badges} off={off} onNavigate={() => setOpen(false)} />
            </div>
            <div className="flex items-center gap-2 border-t border-line pt-3">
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
