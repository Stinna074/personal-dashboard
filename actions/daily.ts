"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

export async function saveFocus(focus: string) {
  const day = todayKey();
  const value = focus.trim().slice(0, 200) || null;
  await db.dailyNote.upsert({ where: { day }, create: { day, focus: value }, update: { focus: value } });
  revalidatePath("/");
}

/** The daily check-in on Today: mood and energy from 1 (low) to 5 (great). */
export async function saveCheckIn(input: { mood?: number | null; energy?: number | null }) {
  const day = todayKey();
  const clean = (v: number | null | undefined) => (v === null ? null : v !== undefined && Number.isInteger(v) && v >= 1 && v <= 5 ? v : undefined);
  const data: { mood?: number | null; energy?: number | null } = {};
  const mood = clean(input.mood);
  const energy = clean(input.energy);
  if (mood !== undefined) data.mood = mood;
  if (energy !== undefined) data.energy = energy;
  await db.dailyNote.upsert({ where: { day }, create: { day, ...data }, update: data });
  revalidatePath("/");
  revalidatePath("/habits");
}
