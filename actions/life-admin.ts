"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { ADMIN_CATEGORIES, addMonthsToDay, remindList } from "@/lib/life-admin";

function refresh() {
  revalidatePath("/life-admin");
  revalidatePath("/");
}

export async function saveAdminItem(input: { id?: string; title: string; category: string; dueDay: string; repeatMonths?: number | string | null; remindDays?: string; notes?: string }) {
  const title = input.title.trim().slice(0, 120);
  if (!title) return { error: "Give it a name, e.g. Passport expires." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDay)) return { error: "Pick the date." };
  const category = ADMIN_CATEGORIES.some((c) => c.value === input.category) ? input.category : "other";
  const repeat = Number(input.repeatMonths);
  const remind = remindList(input.remindDays ?? "30,7");
  const data = {
    title,
    category,
    dueDay: input.dueDay,
    repeatMonths: Number.isInteger(repeat) && repeat > 0 && repeat <= 240 ? repeat : null,
    remindDays: (remind.length ? remind : [30, 7]).join(","),
    notes: input.notes?.trim().slice(0, 2000) || null,
  };
  if (input.id) await db.adminItem.update({ where: { id: input.id }, data });
  else await db.adminItem.create({ data });
  refresh();
  return { ok: true };
}

export async function deleteAdminItem(id: string) {
  await db.adminItem.delete({ where: { id } }).catch(() => null);
  refresh();
}

/** Done or renewed. A repeating item moves to its next date; a one-off item is marked done. */
export async function completeAdminItem(id: string) {
  const item = await db.adminItem.findUnique({ where: { id } });
  if (!item) return;
  if (item.repeatMonths) {
    let next = addMonthsToDay(item.dueDay, item.repeatMonths);
    const today = todayKey();
    // Long overdue: jump to the first date after today.
    for (let i = 0; next <= today && i < 600; i++) next = addMonthsToDay(next, item.repeatMonths);
    await db.adminItem.update({ where: { id }, data: { dueDay: next } });
  } else {
    await db.adminItem.update({ where: { id }, data: { doneAt: new Date() } });
  }
  refresh();
}

export async function reopenAdminItem(id: string) {
  await db.adminItem.update({ where: { id }, data: { doneAt: null } }).catch(() => null);
  refresh();
}
