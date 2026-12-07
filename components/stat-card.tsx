"use client";

import { AreaSparkline, BarSparkline, type Point } from "@/components/charts/sparkline";

type Chart = { kind: "area" | "bar"; color: string; unit: string; max?: number; points: Point[] };

/**
 * Number card: icon top left, trend pill top right, big value, label and note,
 * small chart at the bottom. `highlight` fills the card with the ink colour.
 */
export function StatCard({
  title,
  value,
  note,
  trend,
  trendLabel,
  chart,
  icon,
  highlight,
}: {
  title: string;
  value: string;
  note: string;
  trend?: "up" | "down";
  trendLabel?: string; // defaults to "above avg" / "below avg"
  chart?: Chart;
  icon?: React.ReactNode; // e.g. <Flame size={16} />
  highlight?: boolean;
}) {
  const format = (v: number) => `${v.toLocaleString("nl-NL")}${chart?.unit ?? ""}`;
  const color = highlight ? "var(--on-ink)" : chart?.color ?? "var(--c1)";
  return (
    <section
      className={`card-shadow flex flex-col rounded-3xl p-5 uw:p-6 ${
        highlight ? "bg-brand bg-gradient-to-br from-white/0 to-white/10 dark:to-black/10" : "glass"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`grid size-9 place-items-center rounded-full ${highlight ? "bg-on-ink/15" : "bg-card-hover"}`}>
          {icon}
        </span>
        {trend && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              highlight ? "bg-on-ink/15" : trend === "up" ? "bg-good/15 text-good" : "bg-danger/15 text-danger"
            }`}
          >
            {trend === "up" ? "↑" : "↓"} {trendLabel ?? (trend === "up" ? "above avg" : "below avg")}
          </span>
        )}
      </div>
      <div className="mt-auto flex items-end justify-between gap-4 pt-6">
        <div className="min-w-0">
          <div className="figure text-4xl leading-none">{value}</div>
          <div className="mt-2 text-sm font-semibold">{title}</div>
          <p className={`mt-0.5 text-xs ${highlight ? "opacity-70" : "text-muted"}`}>{note}</p>
        </div>
        {chart && (
          <div className="w-28 shrink-0 uw:w-36">
            {chart.kind === "area" ? (
              <AreaSparkline points={chart.points} color={color} max={chart.max} format={format} ariaLabel={`${title}, recent days`} />
            ) : (
              <BarSparkline points={chart.points} color={color} format={format} ariaLabel={`${title}, recent days`} />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
