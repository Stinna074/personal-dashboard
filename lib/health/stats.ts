import "server-only";
import { db } from "@/lib/db";
import { addDays, shortDayLabel } from "@/lib/dates";

export type Series = { label: string; day: string; value: number | null }[];

export type HealthView = {
  hasData: boolean;
  lastDay: string | null;
  latest: Record<string, { day: string; value: number } | undefined>;
  avg7: Record<string, number | null>;
  series: Record<string, Series>; // last `days` days, null where nothing was recorded
};

const METRICS = [
  "steps",
  "distance",
  "active_energy",
  "exercise_min",
  "resting_hr",
  "hrv",
  "spo2",
  "respiratory_rate",
  "vo2max",
  "weight",
  "sleep_total",
  "sleep_deep",
  "sleep_rem",
  "sleep_core",
  "sleep_awake",
];

export async function getHealth(today: string, days = 30): Promise<HealthView> {
  const from = addDays(today, -(days - 1));
  const rows = await db.healthMetric.findMany({ where: { day: { gte: from, lte: today }, metric: { in: METRICS } } });
  const latestRows = await Promise.all(METRICS.map((m) => db.healthMetric.findFirst({ where: { metric: m, day: { lte: today } }, orderBy: { day: "desc" } })));
  const lastDay = (await db.healthMetric.findFirst({ orderBy: { day: "desc" }, select: { day: true } }))?.day ?? null;

  const by = new Map(rows.map((r) => [`${r.day}|${r.metric}`, r.value]));
  const dayList = Array.from({ length: days }, (_, i) => addDays(from, i));
  const series: HealthView["series"] = {};
  const avg7: HealthView["avg7"] = {};
  for (const m of METRICS) {
    series[m] = dayList.map((d) => ({ day: d, label: shortDayLabel(d), value: by.get(`${d}|${m}`) ?? null }));
    const last7 = series[m].slice(-7).map((p) => p.value).filter((v): v is number => v !== null);
    avg7[m] = last7.length ? last7.reduce((s, v) => s + v, 0) / last7.length : null;
  }
  const latest: HealthView["latest"] = {};
  METRICS.forEach((m, i) => {
    const r = latestRows[i];
    if (r) latest[m] = { day: r.day, value: r.value };
  });
  return { hasData: lastDay !== null, lastDay, latest, avg7, series };
}

/** 7,4 h -> "7 h 24 m" */
export function hoursMinutes(h: number | null | undefined) {
  if (h === null || h === undefined) return "–";
  const total = Math.round(h * 60);
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")} m`;
}

/**
 * Hours slept per day, one number per day: Apple Health (sleep_total) when it has the night,
 * otherwise what you typed in the health log.
 */
export async function sleepByDay(from: string, to: string): Promise<Map<string, { hours: number; source: "apple" | "manual" }>> {
  const [apple, notes] = await Promise.all([
    db.healthMetric.findMany({ where: { metric: "sleep_total", day: { gte: from, lte: to } }, select: { day: true, value: true } }),
    db.dailyNote.findMany({ where: { day: { gte: from, lte: to }, sleepHours: { not: null } }, select: { day: true, sleepHours: true } }),
  ]);
  const out = new Map<string, { hours: number; source: "apple" | "manual" }>();
  for (const n of notes) out.set(n.day, { hours: n.sleepHours!, source: "manual" });
  for (const a of apple) if (a.value > 0) out.set(a.day, { hours: a.value, source: "apple" });
  return out;
}
