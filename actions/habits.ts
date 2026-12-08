"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

function refresh() {
  revalidatePath("/habits");
  revalidatePath("/");
}

const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Checks a habit off for a day, or unchecks it if it was already done. Future days are refused. */
export async function toggleHabit(habitId: string, day: string = todayKey()) {
  if (!isDay(day) || day > todayKey()) return { error: "You can't check off a day in the future." };
  const existing = await db.habitLog.findUnique({ where: { habitId_day: { habitId, day } } });
  if (existing) await db.habitLog.delete({ where: { id: existing.id } });
  else await db.habitLog.create({ data: { habitId, day } });
  refresh();
  return { ok: true, done: !existing };
}

export async function createHabit(input: { name: string; frequency: "daily" | "weekly"; targetPerWeek?: number }) {
  const name = input.name.trim().slice(0, 80);
  if (!name) return { error: "Give the habit a name." };
  const last = await db.habit.findFirst({ orderBy: { sortOrder: "desc" } });
  await db.habit.create({
    data: {
      name,
      frequency: input.frequency === "weekly" ? "weekly" : "daily",
      targetPerWeek: input.frequency === "weekly" ? Math.min(Math.max(input.targetPerWeek ?? 1, 1), 7) : 7,
      sortOrder: (last?.sortOrder ?? -1) + 1,
    },
  });
  refresh();
  return { ok: true };
}

export async function updateHabit(id: string, input: { name?: string; targetPerWeek?: number; frequency?: "daily" | "weekly" }) {
  const data: { name?: string; targetPerWeek?: number; frequency?: string } = {};
  if (input.name !== undefined) {
    const name = input.name.trim().slice(0, 80);
    if (!name) return { error: "Give the habit a name." };
    data.name = name;
  }
  if (input.frequency) data.frequency = input.frequency;
  if (input.targetPerWeek !== undefined) data.targetPerWeek = Math.min(Math.max(Math.round(input.targetPerWeek), 1), 7);
  await db.habit.update({ where: { id }, data });
  refresh();
  return { ok: true };
}

/** Archive hides a habit but keeps its history. */
export async function setHabitActive(id: string, active: boolean) {
  await db.habit.update({ where: { id }, data: { active } });
  refresh();
}

export async function deleteHabit(id: string) {
  await db.habit.delete({ where: { id } }).catch(() => null);
  refresh();
}

export async function reorderHabits(ids: string[]) {
  await db.$transaction(ids.map((id, i) => db.habit.update({ where: { id }, data: { sortOrder: i } })));
  refresh();
}
