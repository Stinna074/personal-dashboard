"use client";

import { useId, useState } from "react";

type Point = { label: string; value: number };

const W = 640;
const H = 220;
const PAD = { top: 12, right: 12, bottom: 24, left: 56 };

/**
 * Line chart with an area fill, a dashed reference line (e.g. zero or a loss limit),
 * y-axis labels and a hover crosshair with tooltip. Handles negative values.
 */
export function LineChart({
  points,
  color,
  unit = "usd",
  reference,
  ariaLabel,
}: {
  points: Point[];
  color: string;
  unit?: "usd" | "eur" | "number";
  reference?: { value: number; label: string; color?: string };
  ariaLabel: string;
}) {
  const id = useId();
  const format = (v: number) =>
    unit === "number"
      ? v.toLocaleString("nl-NL")
      : new Intl.NumberFormat("nl-NL", { style: "currency", currencyDisplay: "narrowSymbol", currency: unit === "eur" ? "EUR" : "USD", maximumFractionDigits: 0 }).format(v);
  const [hover, setHover] = useState<number | null>(null);
  if (points.length === 0) return <p className="py-10 text-center text-sm text-muted">No data yet.</p>;

  const values = points.map((p) => p.value).concat(reference ? [reference.value] : []);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.08;
  min -= pad;
  max += pad;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * innerH;
  const pts = points.map((p, i) => ({ x: x(i), y: y(p.value) }));
  const line = pts.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
  const base = y(Math.max(min, Math.min(max, reference?.value ?? min)));
  const area = `${line} L ${pts.at(-1)!.x} ${base} L ${pts[0].x} ${base} Z`;
  const ticks = [max - pad, (max + min) / 2, min + pad];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-56 w-full"
        role="img"
        aria-label={ariaLabel}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const i = points.length === 1 ? 0 : Math.round(((px - PAD.left) / innerW) * (points.length - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
      >
        <defs>
          <linearGradient id={`lf-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.35" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
              {format(Math.round(t))}
            </text>
          </g>
        ))}
        {reference && (
          <g>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(reference.value)}
              y2={y(reference.value)}
              stroke={reference.color ?? "var(--muted)"}
              strokeDasharray="5 4"
              strokeWidth="1.5"
            />
            <text x={W - PAD.right} y={y(reference.value) - 5} textAnchor="end" fontSize="11" fill={reference.color ?? "var(--muted)"}>
              {reference.label}
            </text>
          </g>
        )}
        <path d={area} fill={`url(#lf-${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <text x={PAD.left} y={H - 6} fontSize="11" fill="var(--muted)">
          {points[0].label}
        </text>
        <text x={W - PAD.right} y={H - 6} textAnchor="end" fontSize="11" fill="var(--muted)">
          {points.at(-1)!.label}
        </text>
        {hover !== null && (
          <>
            <line x1={pts[hover].x} x2={pts[hover].x} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--muted)" strokeOpacity="0.5" strokeDasharray="3 3" />
            <circle cx={pts[hover].x} cy={pts[hover].y} r="5" fill={color} stroke="var(--card)" strokeWidth="2" />
          </>
        )}
        {hover === null && <circle cx={pts.at(-1)!.x} cy={pts.at(-1)!.y} r="5" fill={color} stroke="var(--card)" strokeWidth="2" />}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${(pts[hover].x / W) * 100}%` }}
        >
          <div className="text-muted">{points[hover].label}</div>
          <div className="font-semibold">{format(points[hover].value)}</div>
        </div>
      )}
    </div>
  );
}
