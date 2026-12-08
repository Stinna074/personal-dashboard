"use client";

import { AreaSparkline, BarSparkline, type Point } from "@/components/charts/sparkline";

type Chart = { kind: "area" | "bar"; color: string; unit: string; max?: number; points: Point[] };

/**
 * Number card: label with a small icon top left, trend pill top right, big value and note,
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
        highlight ? "bg-brand" : "glass"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className={`flex min-w-0 items-center gap-2 text-sm font-medium ${highlight ? "" : "[&_svg]:text-muted"}`}>
          <span className="shrink-0 [&_svg]:size-4">{icon}</span>
          <span className="min-w-0 leading-snug">{title}</span>
        </div>
        {trend && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              highlight ? "bg-on-ink/15" : trend === "up" ? "bg-good/15 text-good" : "bg-danger/15 text-danger"
            }`}
          >
            {trendLabel ?? (trend === "up" ? "above average" : "below average")}
          </span>
        )}
      </div>
      <div className="mt-auto flex items-end justify-between gap-4 pt-5">
        <div className="min-w-0">
          <div className="figure text-4xl leading-none">{value}</div>
          <p className={`mt-2 text-xs ${highlight ? "opacity-75" : "text-muted"}`}>{note}</p>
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
