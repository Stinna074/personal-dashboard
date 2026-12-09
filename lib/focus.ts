import "server-only";
import { db } from "@/lib/db";

/** Focus minutes per day between two days (inclusive). */
export async function focusMinutesByDay(from: string, to: string): Promise<Map<string, number>> {
  const rows = await db.focusSession.groupBy({ by: ["day"], where: { day: { gte: from, lte: to } }, _sum: { minutes: true } });
  return new Map(rows.map((r) => [r.day, r._sum.minutes ?? 0]));
}

export function minutesLabel(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}
