import "server-only";
import { db } from "@/lib/db";
import { addDays, dayKey, formatDay } from "@/lib/dates";

export type DayStat = {
  day: string;
  label: string; // "Mon 07-12"
  total: number;
  done: number;
  priorityTotal: number;
  priorityDone: number;
  completion: number; // 0-100
};

function shortLabel(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  return `${weekday} ${formatDay(day).slice(0, 5)}`;
}

/** Task numbers for the last `days` days, oldest first, ending with today. */
export async function taskHistory(today: string, days = 7): Promise<DayStat[]> {
  const keys = Array.from({ length: days }, (_, i) => addDays(today, i - (days - 1)));
  const tasks = await db.task.findMany({
    where: { day: { gte: keys[0], lte: today } },
    select: { day: true, done: true, isPriority: true },
  });
  return keys.map((day) => {
    const list = tasks.filter((t) => t.day === day);
    const done = list.filter((t) => t.done).length;
    const prio = list.filter((t) => t.isPriority);
    return {
      day,
      label: shortLabel(day),
      total: list.length,
      done,
      priorityTotal: prio.length,
      priorityDone: prio.filter((t) => t.done).length,
      completion: list.length ? Math.round((done / list.length) * 100) : 0,
    };
  });
}

/** Days in a row (up to today) on which you finished at least one task. */
export async function doneStreak(today: string): Promise<number> {
  const since = new Date(Date.now() - 120 * 86_400_000);
  const done = await db.task.findMany({ where: { done: true, doneAt: { gte: since } }, select: { doneAt: true } });
  const days = new Set(done.map((t) => dayKey(t.doneAt!)));
  // Today still counts as "in progress": start from yesterday if nothing is done yet today.
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
