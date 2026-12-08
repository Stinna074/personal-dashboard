"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { ensureFixedCosts } from "@/lib/money/fixed";
import { todayKey } from "@/lib/dates";

function num(v: string | number): number {
  if (typeof v === "number") return v;
  let t = v.trim().replace(/[€\s]/g, "");
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  return Number(t);
}

export async function saveFixedCost(input: { id?: string; name: string; amount: string | number; categoryId: string; interval: string; nextDay: string; match?: string; active?: boolean }) {
  const name = input.name.trim().slice(0, 80);
  const amount = num(input.amount);
  if (!name) return { error: "Give it a name." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Fill in the amount, e.g. 12,99." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.nextDay)) return { error: "Pick the date of the next payment." };
  if (!(await db.budgetCategory.findUnique({ where: { id: input.categoryId } }))) return { error: "Pick a category." };
  const interval = input.interval === "yearly" ? "yearly" : "monthly";
  const data = {
    name,
    amount: Math.round(amount * 100) / 100,
    categoryId: input.categoryId,
    interval,
    nextDay: input.nextDay,
    anchorDay: Number(input.nextDay.slice(8, 10)),
    match: input.match?.trim().toLowerCase().slice(0, 60) || null,
    active: input.active ?? true,
  };
  if (input.id) await db.fixedCost.update({ where: { id: input.id }, data });
  else await db.fixedCost.create({ data });
  await ensureFixedCosts(todayKey());
  revalidatePath("/money");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteFixedCost(id: string) {
  // Payments already booked stay in your transactions.
  await db.fixedCost.delete({ where: { id } }).catch(() => null);
  revalidatePath("/money");
}
