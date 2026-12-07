import "server-only";
import { db } from "@/lib/db";
import { addDays, daysInMonth, shortDayLabel, weekStart } from "@/lib/dates";

export type HabitView = {
  id: string;
  name: string;
  frequency: "daily" | "weekly";
  targetPerWeek: number;
  active: boolean;
  doneToday: boolean;
  weekCount: number; // check-ins this week (Mon-Sun)
  streak: number; // days for daily habits, weeks for weekly habits
  last7: { day: string; done: boolean }[];
  days: string[]; // every logged day (for the heatmap), newest last
};

/** Daily habit: days in a row up to today (or yesterday if today is not done yet). */
function dailyStreak(days: Set<string>, today: string) {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Weekly habit: weeks in a row where the target was reached (this week counts once reached). */
function weeklyStreak(days: string[], target: number, today: string) {
  const perWeek = new Map<string, number>();
  for (const d of days) perWeek.set(weekStart(d), (perWeek.get(weekStart(d)) ?? 0) + 1);
  let week = weekStart(today);
  if ((perWeek.get(week) ?? 0) < target) week = addDays(week, -7);
  let streak = 0;
  while ((perWeek.get(week) ?? 0) >= target) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

export async function getHabits(today: string, { includeArchived = false } = {}): Promise<HabitView[]> {
  const since = addDays(today, -400);
  const habits = await db.habit.findMany({
    where: includeArchived ? {} : { active: true },
    orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    include: { logs: { where: { day: { gte: since } }, select: { day: true }, orderBy: { day: "asc" } } },
  });
  const monday = weekStart(today);
  const last7Keys = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return habits.map((h) => {
    const days = h.logs.map((l) => l.day);
    const set = new Set(days);
    const frequency = h.frequency === "weekly" ? "weekly" : "daily";
    return {
      id: h.id,
      name: h.name,
      frequency,
      targetPerWeek: h.targetPerWeek,
      active: h.active,
      doneToday: set.has(today),
      weekCount: days.filter((d) => d >= monday && d <= addDays(monday, 6)).length,
      streak: frequency === "daily" ? dailyStreak(set, today) : weeklyStreak(days, h.targetPerWeek, today),
      last7: last7Keys.map((day) => ({ day, done: set.has(day) })),
      days,
    };
  });
}

export type HeatCell = { day: string; done: number; total: number; future: boolean };

/** One cell per day of the month: how many of the chosen habits were done. */
export function monthHeatmap(habits: HabitView[], month: string, today: string, habitId?: string): HeatCell[] {
  const chosen = habitId ? habits.filter((h) => h.id === habitId) : habits.filter((h) => h.frequency === "daily");
  const sets = chosen.map((h) => new Set(h.days));
  return Array.from({ length: daysInMonth(month) }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, "0")}`;
    return {
      day,
      done: sets.filter((s) => s.has(day)).length,
      total: chosen.length,
      future: day > today,
    };
  });
}

/** Share of daily habits done per day, for the last `n` days (oldest first). */
export function dailyConsistency(habits: HabitView[], today: string, n = 14) {
  const daily = habits.filter((h) => h.frequency === "daily");
  const sets = daily.map((h) => new Set(h.days));
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(today, i - (n - 1));
    const done = sets.filter((s) => s.has(day)).length;
    return { day, label: shortDayLabel(day), value: daily.length ? Math.round((done / daily.length) * 100) : 0 };
  });
}
