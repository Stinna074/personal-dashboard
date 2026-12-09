"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";

function num(v: string | number): number {
  if (typeof v === "number") return v;
  let t = v.trim().replace(/[€\s]/g, "");
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  return Number(t);
}

export async function saveNetWorthItem(input: { id?: string; name: string; kind: string; value: string | number; note?: string }) {
  const name = input.name.trim().slice(0, 80);
  const value = num(input.value);
  if (!name) return { error: "Give it a name, e.g. Bank account or Study loan." };
  if (!Number.isFinite(value) || value < 0) return { error: "Fill in the amount as a positive number, e.g. 2.500,00." };
  const data = { name, kind: input.kind === "debt" ? "debt" : "asset", value: Math.round(value * 100) / 100, note: input.note?.trim().slice(0, 200) || null };
  if (input.id) await db.netWorthItem.update({ where: { id: input.id }, data });
  else await db.netWorthItem.create({ data });
  revalidatePath("/money");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteNetWorthItem(id: string) {
  await db.netWorthItem.delete({ where: { id } }).catch(() => null);
  revalidatePath("/money");
  revalidatePath("/");
}
