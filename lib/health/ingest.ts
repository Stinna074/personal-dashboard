import "server-only";
import { db } from "@/lib/db";

/*
 * Saves Apple Health data as one value per metric per day.
 *
 * Accepts two shapes:
 * 1. The JSON that the iPhone app "Health Auto Export" sends (REST API automation):
 *    { data: { metrics: [ { name: "step_count", units: "count", data: [ { date: "2026-12-07 00:00:00 +0100", qty: 8123 } ] } ] } }
 * 2. A simple list, handy for an Apple Shortcut:
 *    { metrics: [ { day: "2026-12-07", metric: "steps", value: 8123 } ] }
 *
 * A day that is sent again replaces the old value, so re-sending never double counts.
 */

// Health Auto Export name -> our metric, and whether values within a day add up (sum) or average.
const MAP: Record<string, { metric: string; how: "sum" | "avg" | "last"; scale?: (v: number, unit: string) => number; unit: string }> = {
  step_count: { metric: "steps", how: "sum", unit: "steps" },
  walking_running_distance: { metric: "distance", how: "sum", unit: "km", scale: (v, u) => (u === "mi" ? v * 1.609 : u === "m" ? v / 1000 : v) },
  active_energy: { metric: "active_energy", how: "sum", unit: "kcal", scale: (v, u) => (u === "kJ" ? v / 4.184 : v) },
  apple_exercise_time: { metric: "exercise_min", how: "sum", unit: "min" },
  apple_stand_hour: { metric: "stand_hours", how: "sum", unit: "h" },
  flights_climbed: { metric: "flights", how: "sum", unit: "floors" },
  resting_heart_rate: { metric: "resting_hr", how: "avg", unit: "bpm" },
  heart_rate_variability: { metric: "hrv", how: "avg", unit: "ms" },
  walking_heart_rate_average: { metric: "walking_hr", how: "avg", unit: "bpm" },
  respiratory_rate: { metric: "respiratory_rate", how: "avg", unit: "/min" },
  blood_oxygen_saturation: { metric: "spo2", how: "avg", unit: "%", scale: (v) => (v <= 1 ? v * 100 : v) },
  vo2_max: { metric: "vo2max", how: "last", unit: "ml/kg/min" },
  weight_body_mass: { metric: "weight", how: "last", unit: "kg", scale: (v, u) => (u === "lb" ? v * 0.4536 : v) },
  body_fat_percentage: { metric: "body_fat", how: "last", unit: "%", scale: (v) => (v <= 1 ? v * 100 : v) },
  body_temperature: { metric: "body_temp", how: "avg", unit: "°C" },
  apple_sleeping_wrist_temperature: { metric: "wrist_temp", how: "avg", unit: "°C" },
};

const SLEEP_FIELDS: Record<string, string> = {
  totalSleep: "sleep_total",
  asleep: "sleep_total",
  deep: "sleep_deep",
  rem: "sleep_rem",
  core: "sleep_core",
  awake: "sleep_awake",
  inBed: "sleep_in_bed",
};

type Acc = { values: number[]; how: "sum" | "avg" | "last"; unit: string };

const dayOf = (date: unknown) => (typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : null);

export async function ingestHealth(body: unknown, source = "apple-health"): Promise<{ saved: number; metrics: string[] }> {
  const acc = new Map<string, Acc>(); // key: day|metric
  const add = (day: string, metric: string, value: number, how: Acc["how"], unit: string) => {
    if (!Number.isFinite(value)) return;
    const k = `${day}|${metric}`;
    const a = acc.get(k) ?? { values: [], how, unit };
    a.values.push(value);
    acc.set(k, a);
  };

  const b = body as { data?: { metrics?: unknown[] }; metrics?: unknown[] } | unknown[];
  const list = Array.isArray(b) ? b : (b?.data?.metrics ?? b?.metrics ?? []);

  for (const raw of list as Record<string, unknown>[]) {
    // Simple shape
    if (typeof raw.metric === "string" && typeof raw.value === "number") {
      const day = dayOf(raw.day ?? raw.date);
      if (day) add(day, raw.metric, raw.value, "last", String(raw.unit ?? ""));
      continue;
    }
    // Health Auto Export shape
    const name = String(raw.name ?? "");
    const units = String(raw.units ?? "");
    const points = (raw.data as Record<string, unknown>[]) ?? [];
    if (name === "sleep_analysis") {
      for (const p of points) {
        const day = dayOf(p.date ?? p.sleepEnd);
        if (!day) continue;
        for (const [field, metric] of Object.entries(SLEEP_FIELDS)) {
          const v = Number(p[field]);
          if (v > 0) add(day, metric, v, "sum", "h");
        }
      }
      continue;
    }
    if (name === "heart_rate") {
      for (const p of points) {
        const day = dayOf(p.date);
        if (day && p.Avg !== undefined) add(day, "heart_rate_avg", Number(p.Avg), "avg", "bpm");
      }
      continue;
    }
    const m = MAP[name];
    if (!m) continue;
    for (const p of points) {
      const day = dayOf(p.date);
      if (!day) continue;
      const v = Number(p.qty ?? p.Avg ?? p.value);
      add(day, m.metric, m.scale ? m.scale(v, units) : v, m.how, m.unit);
    }
  }

  // Asleep and totalSleep can both be present for one night: keep the larger instead of adding them.
  for (const [k, a] of acc) if (k.endsWith("|sleep_total") && a.values.length > 1) a.values = [Math.max(...a.values)];

  let saved = 0;
  for (const [k, a] of acc) {
    const [day, metric] = k.split("|");
    const value =
      a.how === "sum" ? a.values.reduce((s, v) => s + v, 0) : a.how === "avg" ? a.values.reduce((s, v) => s + v, 0) / a.values.length : a.values.at(-1)!;
    const rounded = Math.round(value * 100) / 100;
    await db.healthMetric.upsert({
      where: { day_metric: { day, metric } },
      create: { day, metric, value: rounded, unit: a.unit || null, source },
      update: { value: rounded, unit: a.unit || null, source },
    });
    saved++;
  }
  return { saved, metrics: [...new Set([...acc.keys()].map((k) => k.split("|")[1]))] };
}
