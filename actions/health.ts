"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= todayKey();

function refresh() {
  revalidatePath("/habits");
  revalidatePath("/");
}

export async function saveSleep(day: string, hours: number | null, quality: number | null) {
  if (!isDay(day)) return { error: "Pick today or an earlier day." };
  const sleepHours = hours === null || Number.isNaN(hours) ? null : Math.min(Math.max(hours, 0), 24);
  const sleepQuality = quality === null ? null : Math.min(Math.max(Math.round(quality), 1), 5);
  await db.dailyNote.upsert({
    where: { day },
    create: { day, sleepHours, sleepQuality },
    update: { sleepHours, sleepQuality },
  });
  refresh();
  return { ok: true };
}

export async function saveJournal(day: string, text: string) {
  if (!isDay(day)) return { error: "Pick today or an earlier day." };
  const journal = text.trim().slice(0, 5000) || null;
  await db.dailyNote.upsert({ where: { day }, create: { day, journal }, update: { journal } });
  refresh();
  return { ok: true };
}

export async function addWorkout(day: string, input: { type: string; minutes?: number | null; notes?: string }) {
  if (!isDay(day)) return { error: "Pick today or an earlier day." };
  const type = input.type.trim().slice(0, 60);
  if (!type) return { error: "What kind of workout was it?" };
  const minutes = input.minutes && input.minutes > 0 ? Math.min(Math.round(input.minutes), 600) : null;
  await db.workout.create({ data: { day, type, minutes, notes: input.notes?.trim().slice(0, 500) || null } });
  refresh();
  return { ok: true };
}

export async function deleteWorkout(id: string) {
  await db.workout.delete({ where: { id } }).catch(() => null);
  refresh();
}
