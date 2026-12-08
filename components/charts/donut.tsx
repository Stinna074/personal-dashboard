"use client";

import { useState } from "react";

export type Slice = { label: string; value: number; color: string };

const SIZE = 170;
const STROKE = 22;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const GAP = 4; // px of surface between slices

/** Donut chart with a big number in the middle, legend and hover. */
export function Donut({ slices, centerValue, centerLabel, stacked = false }: { slices: Slice[]; centerValue: string; centerLabel: string; stacked?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const visible = slices.filter((s) => s.value > 0).length;
  let offset = 0;

  return (
    <div className={`flex flex-col items-center gap-5 ${stacked ? "" : "sm:flex-row lg:flex-col xl:flex-row"}`}>
      <div className="relative shrink-0">
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="-rotate-90" role="img" aria-label={`${centerValue} ${centerLabel}`}>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--line)" strokeWidth={STROKE} />
          {total > 0 &&
            slices.map((s, i) => {
              if (s.value === 0) return null;
              const len = (s.value / total) * C;
              const dash = Math.max(len - (visible > 1 ? GAP : 0), 1);
              const el = (
                <circle
                  key={s.label}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={hover === i ? STROKE + 6 : STROKE}
                  strokeDasharray={`${dash} ${C - dash}`}
                  strokeDashoffset={-offset}
                  className="cursor-pointer transition-opacity duration-150"
                  opacity={hover === null || hover === i ? 1 : 0.5}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="figure text-4xl">{hover === null ? centerValue : slices[hover].value}</div>
            <div className="mt-1 max-w-[100px] text-[11px] leading-tight text-muted">{hover === null ? centerLabel : slices[hover].label}</div>
          </div>
        </div>
      </div>
      <ul className="w-full space-y-3">
        {slices.map((s, i) => (
          <li
            key={s.label}
            className={`flex items-center justify-between gap-3 rounded-lg px-2 py-1 text-sm transition-colors ${hover === i ? "bg-card-hover" : ""}`}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-3 shrink-0 rounded-full" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
