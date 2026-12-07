"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
import { AreaSparkline, BarSparkline, type Point } from "@/components/charts/sparkline";

type Chart = { kind: "area" | "bar"; color: string; unit: string; max?: number; points: Point[] };

export function StatCard({
  title,
  value,
  note,
  trend,
  chart,
}: {
  title: string;
  value: string;
  note: string;
  trend?: "up" | "down";
  chart: Chart;
}) {
  const format = (v: number) => `${v.toLocaleString("nl-NL")}${chart.unit}`;
  return (
    <section className="card-shadow rounded-2xl border border-line bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-3xl font-bold tabular-nums">{value}</div>
          <div className="mt-0.5 font-medium">{title}</div>
        </div>
        {trend && (
          <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${trend === "up" ? "bg-emerald-500/15 text-emerald-500" : "bg-rose-500/15 text-rose-400"}`}>
            {trend === "up" ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {trend === "up" ? "On track" : "Below avg"}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">{note}</p>
      <div className="mt-3">
        {chart.kind === "area" ? (
          <AreaSparkline points={chart.points} color={chart.color} max={chart.max} format={format} ariaLabel={`${title}, last 7 days`} />
        ) : (
          <BarSparkline points={chart.points} color={chart.color} format={format} ariaLabel={`${title}, last 7 days`} />
        )}
      </div>
    </section>
  );
}
