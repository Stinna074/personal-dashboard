"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toggleHabit } from "@/actions/habits";

type Cell = { day: string; done: number; total: number; future: boolean };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Colour step for a share of habits done (one hue, light to dark). */
function shade(cell: Cell) {
  if (cell.future) return "transparent";
  if (cell.total === 0 || cell.done === 0) return "var(--line)";
  const share = cell.done / cell.total;
  const pct = share >= 1 ? 100 : share >= 0.75 ? 78 : share >= 0.5 ? 58 : share >= 0.25 ? 40 : 24;
  return `color-mix(in oklab, var(--c1) ${pct}%, var(--card))`;
}

function label(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  return `${weekday} ${String(d).padStart(2, "0")}-${String(m).padStart(2, "0")}-${y}`;
}

export function HabitHeatmap({
  cells: initial,
  monthLabel,
  prevHref,
  nextHref,
  filters,
  selectedHabit,
}: {
  cells: Cell[];
  monthLabel: string;
  prevHref: string;
  nextHref: string | null;
  filters: { label: string; href: string; active: boolean }[];
  selectedHabit: { id: string; name: string } | null;
}) {
  const [cells, setCells] = useState(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  const [hover, setHover] = useState<Cell | null>(null);
  const [, start] = useTransition();
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setCells(initial);
  }

  const [y, m] = cells[0].day.split("-").map(Number);
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const doneDays = cells.filter((c) => !c.future && c.total > 0 && c.done === c.total).length;
  const pastDays = cells.filter((c) => !c.future).length;

  function onClick(cell: Cell) {
    if (!selectedHabit || cell.future) return;
    setCells((list) => list.map((c) => (c.day === cell.day ? { ...c, done: c.done ? 0 : 1 } : c)));
    start(async () => {
      await toggleHabit(selectedHabit.id, cell.day);
    });
  }

  const info = hover
    ? hover.future
      ? `${label(hover.day)}: still to come`
      : selectedHabit
        ? `${label(hover.day)}: ${hover.done ? "done" : "not done"} · click to change`
        : `${label(hover.day)}: ${hover.done} of ${hover.total} daily habits`
    : selectedHabit
      ? `${selectedHabit.name}: done on ${doneDays} of ${pastDays} days. Click a day to fix a missed check-off.`
      : `All daily habits done on ${doneDays} of ${pastDays} days.`;

  return (
    <div>
      {/* Filters: one row above the chart */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {filters.map((f) => (
          <Link
            key={f.href}
            href={f.href}
            scroll={false}
            className={`rounded-full px-3 py-1 text-xs transition-colors ${
              f.active ? "bg-brand font-medium" : "border border-line text-muted hover:bg-card-hover hover:text-fg"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <div className="mb-3 flex items-center justify-between">
        <Link href={prevHref} scroll={false} aria-label="Previous month" className="rounded-lg p-1.5 text-muted hover:bg-card-hover hover:text-fg">
          <ChevronLeft size={18} />
        </Link>
        <div className="font-semibold">{monthLabel}</div>
        {nextHref ? (
          <Link href={nextHref} scroll={false} aria-label="Next month" className="rounded-lg p-1.5 text-muted hover:bg-card-hover hover:text-fg">
            <ChevronRight size={18} />
          </Link>
        ) : (
          <span className="w-[30px]" />
        )}
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-muted">
        {WEEKDAYS.map((d) => (
          <div key={d}>{d}</div>
        ))}
        {Array.from({ length: firstWeekday }, (_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {cells.map((c) => (
          <button
            key={c.day}
            type="button"
            onMouseEnter={() => setHover(c)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(c)}
            onClick={() => onClick(c)}
            aria-label={label(c.day)}
            disabled={c.future}
            className={`aspect-square rounded-lg text-xs font-medium transition-transform ${
              c.future ? "border border-dashed border-line text-muted/50" : "text-fg hover:scale-110"
            } ${selectedHabit && !c.future ? "cursor-pointer" : "cursor-default"}`}
            style={{ background: shade(c) }}
          >
            {Number(c.day.slice(8))}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span className="min-h-[1.25rem]">{info}</span>
        <span className="flex items-center gap-1.5">
          Less
          {[0, 24, 40, 58, 78, 100].map((p) => (
            <span
              key={p}
              className="size-3 rounded"
              style={{ background: p === 0 ? "var(--line)" : `color-mix(in oklab, var(--c1) ${p}%, var(--card))` }}
            />
          ))}
          More
        </span>
      </div>
    </div>
  );
}
