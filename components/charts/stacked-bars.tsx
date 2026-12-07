"use client";

import { useState } from "react";

type Bar = { label: string; parts: { name: string; value: number; color: string }[] };

/** Stacked bars, e.g. sleep stages per night. Hover a bar for the numbers. */
const UNITS = {
  hours: (h: number) => {
    const m = Math.round(h * 60);
    return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
  },
  number: (v: number) => v.toLocaleString("nl-NL"),
};

export function StackedBars({ bars, unit: unitName, ariaLabel }: { bars: Bar[]; unit: keyof typeof UNITS; ariaLabel: string }) {
  const unit = UNITS[unitName];
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...bars.map((b) => b.parts.reduce((s, p) => s + p.value, 0)), 1);
  const active = hover !== null ? bars[hover] : null;
  return (
    <div>
      <div className="flex h-40 items-end gap-1" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        {bars.map((b, i) => {
          const total = b.parts.reduce((s, p) => s + p.value, 0);
          return (
            <div key={i} className="flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)}>
              <div
                className={`flex flex-col-reverse overflow-hidden rounded-md transition-opacity ${hover !== null && hover !== i ? "opacity-50" : ""}`}
                style={{ height: `${(total / max) * 100}%`, minHeight: total ? 3 : 0 }}
              >
                {b.parts.map((p) => (
                  <div key={p.name} style={{ height: `${total ? (p.value / total) * 100 : 0}%`, background: p.color }} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex min-h-10 flex-wrap items-center justify-between gap-2 text-xs text-muted">
        {active ? (
          <>
            <span className="font-medium text-fg">{active.label}</span>
            <span className="flex flex-wrap gap-3">
              {active.parts.map((p) => (
                <span key={p.name} className="flex items-center gap-1">
                  <span className="size-2 rounded-full" style={{ background: p.color }} /> {p.name} {unit(p.value)}
                </span>
              ))}
            </span>
          </>
        ) : (
          <>
            <span>{bars[0]?.label}</span>
            <span className="flex gap-3">
              {bars[0]?.parts.map((p) => (
                <span key={p.name} className="flex items-center gap-1">
                  <span className="size-2 rounded-full" style={{ background: p.color }} /> {p.name}
                </span>
              ))}
            </span>
            <span>{bars.at(-1)?.label}</span>
          </>
        )}
      </div>
    </div>
  );
}
