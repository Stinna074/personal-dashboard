"use client";

import { useId, useState } from "react";

export type Point = { label: string; value: number };

const W = 280;
const H = 84;
const PAD_X = 6;
const PAD_TOP = 10;
const PAD_BOTTOM = 6;

function coords(points: Point[], max: number) {
  const step = (W - PAD_X * 2) / Math.max(points.length - 1, 1);
  return points.map((p, i) => ({
    x: PAD_X + i * step,
    y: PAD_TOP + (1 - (max ? p.value / max : 0)) * (H - PAD_TOP - PAD_BOTTOM),
  }));
}

/** Smooth line through points (Catmull-Rom converted to Bézier curves). */
function smoothPath(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = Math.min(H - PAD_BOTTOM, Math.max(PAD_TOP, p1.y + (p2.y - p0.y) / 6));
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = Math.min(H - PAD_BOTTOM, Math.max(PAD_TOP, p2.y - (p3.y - p1.y) / 6));
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function Tooltip({ x, label, value }: { x: number; label: string; value: string }) {
  const left = `${(x / W) * 100}%`;
  return (
    <div
      className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs text-fg"
      style={{ left }}
    >
      <div className="text-muted">{label}</div>
      <div className="font-semibold text-fg">{value}</div>
    </div>
  );
}

/** Area sparkline with hover tooltip. One series, so the card title names it. */
export function AreaSparkline({
  points,
  color,
  max,
  format = (v) => String(v),
  ariaLabel,
}: {
  points: Point[];
  color: string; // CSS colour, e.g. "var(--c1)"
  max?: number;
  format?: (v: number) => string;
  ariaLabel: string;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const top = max ?? Math.max(...points.map((p) => p.value), 1);
  const pts = coords(points, top);
  const line = smoothPath(pts);
  const area = `${line} L ${pts.at(-1)!.x} ${H} L ${pts[0].x} ${H} Z`;
  const active = hover ?? points.length - 1;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={ariaLabel}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - box.left) / box.width) * W;
          const step = (W - PAD_X * 2) / Math.max(points.length - 1, 1);
          setHover(Math.max(0, Math.min(points.length - 1, Math.round((x - PAD_X) / step))));
        }}
      >
        <defs>
          <linearGradient id={`fill-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.2" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#fill-${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
        {hover !== null && (
          <line x1={pts[hover].x} x2={pts[hover].x} y1={PAD_TOP - 4} y2={H} stroke="var(--muted)" strokeOpacity="0.4" strokeDasharray="3 3" />
        )}
        <circle cx={pts[active].x} cy={pts[active].y} r="5" fill={color} stroke="var(--card)" strokeWidth="2" />
        {/* Large invisible hit area */}
        <rect x="0" y="0" width={W} height={H} fill="transparent" />
      </svg>
      {hover !== null && <Tooltip x={pts[hover].x} label={points[hover].label} value={format(points[hover].value)} />}
    </div>
  );
}

/** Small bar chart with hover tooltip. */
export function BarSparkline({
  points,
  color,
  format = (v) => String(v),
  ariaLabel,
}: {
  points: Point[];
  color: string;
  format?: (v: number) => string;
  ariaLabel: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const top = Math.max(...points.map((p) => p.value), 1);
  const gap = 8;
  const barW = (W - gap * (points.length - 1)) / points.length;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        {points.map((p, i) => {
          const h = Math.max((p.value / top) * (H - PAD_TOP), p.value > 0 ? 6 : 3);
          const x = i * (barW + gap);
          const y = H - h;
          const r = Math.min(4, barW / 2);
          // Bar with rounded top corners, flat on the baseline.
          const d = `M ${x} ${H} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${x + barW - r} ${y} Q ${x + barW} ${y} ${x + barW} ${y + r} L ${x + barW} ${H} Z`;
          return (
            <g key={p.label} onMouseEnter={() => setHover(i)}>
              <rect x={x - gap / 2} y={0} width={barW + gap} height={H} fill="transparent" />
              <path d={d} fill={color} opacity={p.value === 0 ? 0.25 : hover === null || hover === i ? 1 : 0.55} />
            </g>
          );
        })}
      </svg>
      {hover !== null && <Tooltip x={hover * (barW + gap) + barW / 2} label={points[hover].label} value={format(points[hover].value)} />}
    </div>
  );
}
