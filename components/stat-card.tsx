"use client";

import { AreaSparkline, BarSparkline, type Point } from "@/components/charts/sparkline";

type Chart = { kind: "area" | "bar"; color: string; unit: string; max?: number; points: Point[] };

export function StatCard({
  title,
  value,
  note,
  trend,
  trendLabel,
  chart,
}: {
  title: string;
  value: string;
  note: string;
  trend?: "up" | "down";
  trendLabel?: string; // defaults to "above avg" / "below avg"
  chart: Chart;
}) {
  const format = (v: number) => `${v.toLocaleString("nl-NL")}${chart.unit}`;
  return (
    // On ultrawide screens the side column is wide but short, so the chart sits next to the number.
    <section className="flex flex-col rounded-xl border border-line bg-card p-5 uw:grid uw:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] uw:items-end uw:gap-x-6 uw:p-6">
      <div className="uw:col-start-1">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="label-caps font-mono text-muted">{title}</h2>
        {trend && (
          <span className={`label-caps font-mono ${trend === "up" ? "text-good" : "text-danger"}`}>
            {trend === "up" ? "▲" : "▼"} {trendLabel ?? (trend === "up" ? "above avg" : "below avg")}
          </span>
        )}
      </div>
      <div className="figure mt-3 text-5xl leading-none uw:text-6xl">{value}</div>
      <p className="mt-2 text-xs text-muted">{note}</p>
      </div>
      <div className="mt-auto pt-4 uw:col-start-2 uw:row-start-1 uw:pt-0">
        {chart.kind === "area" ? (
          <AreaSparkline points={chart.points} color={chart.color} max={chart.max} format={format} ariaLabel={`${title}, last 7 days`} />
        ) : (
          <BarSparkline points={chart.points} color={chart.color} format={format} ariaLabel={`${title}, last 7 days`} />
        )}
      </div>
    </section>
  );
}
