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
