"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

/** Saves a finished (or stopped) focus block. */
export async function logFocus(input: { minutes: number; taskId?: string | null; label?: string }) {
  const minutes = Math.round(input.minutes);
  if (!Number.isFinite(minutes) || minutes < 1) return { error: "Too short to save." };
  const taskId = input.taskId && (await db.task.findUnique({ where: { id: input.taskId }, select: { id: true } })) ? input.taskId : null;
  await db.focusSession.create({ data: { day: todayKey(), minutes: Math.min(minutes, 240), taskId, label: input.label?.trim().slice(0, 200) || null } });
  revalidatePath("/");
  revalidatePath("/week");
  return { ok: true };
}
