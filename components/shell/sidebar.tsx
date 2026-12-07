"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Briefcase,
  CalendarCheck,
  ChartCandlestick,
  LogOut,
  Menu,
  Sun,
  Target,
  Wallet,
  X,
} from "lucide-react";
import { NAV_ITEMS } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";
import { logout } from "@/app/login/actions";

const ICONS = {
  sun: Sun,
  activity: Activity,
  chart: ChartCandlestick,
  briefcase: Briefcase,
  wallet: Wallet,
  target: Target,
  calendar: CalendarCheck,
};

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
              active ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-card-hover hover:text-fg"
            }`}
          >
            <Icon size={18} strokeWidth={1.75} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Footer({ theme }: { theme: "dark" | "light" }) {
  return (
    <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-4">
      <ThemeToggle initial={theme} />
      <form action={logout}>
        <button className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-card-hover hover:text-fg">
          <LogOut size={16} /> Lock
        </button>
      </form>
    </div>
  );
}

export function Sidebar({ theme }: { theme: "dark" | "light" }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-card p-4 md:flex">
        <div className="mb-6 px-3 text-lg font-semibold tracking-tight">Dashboard</div>
        <NavLinks />
        <p className="mt-6 px-3 text-xs text-muted">
          Quick add: <kbd className="rounded border border-line px-1">Ctrl</kbd>/<kbd className="rounded border border-line px-1">⌘</kbd>+<kbd className="rounded border border-line px-1">K</kbd>
        </p>
        <Footer theme={theme} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-card/95 px-4 py-3 backdrop-blur md:hidden">
        <span className="font-semibold">Dashboard</span>
        <button aria-label="Open menu" onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-card-hover">
          <Menu size={22} />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-card p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between px-3">
              <span className="text-lg font-semibold">Dashboard</span>
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-lg p-1.5 hover:bg-card-hover">
                <X size={20} />
              </button>
            </div>
            <NavLinks onNavigate={() => setOpen(false)} />
            <Footer theme={theme} />
          </aside>
        </div>
      )}
    </>
  );
}
