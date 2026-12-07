"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";

const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
// Accepts Dutch ("1.234,56") and plain ("1234.56") amounts.
function parseAmount(v: string | number) {
  if (typeof v === "number") return v;
  const s = v.trim();
  if (/^\d+(\.\d{1,2})?$/.test(s)) return Number(s);
  return num(s);
}

function refresh() {
  revalidatePath("/money");
}

export async function saveTransaction(input: { id?: string; day: string; amount: string | number; categoryId: string; note?: string }) {
  const amount = Math.abs(parseAmount(input.amount));
  if (!isDay(input.day)) return { error: "Pick a date." };
  if (!amount || Number.isNaN(amount)) return { error: "Enter an amount." };
  if (!input.categoryId) return { error: "Pick a category." };
  const data = { day: input.day, amount: Math.round(amount * 100) / 100, categoryId: input.categoryId, note: input.note?.trim().slice(0, 200) || null };
  if (input.id) await db.transaction.update({ where: { id: input.id }, data });
  else await db.transaction.create({ data });
  refresh();
  return { ok: true };
}

export async function deleteTransaction(id: string) {
  await db.transaction.delete({ where: { id } }).catch(() => null);
  refresh();
}

export async function saveCategory(input: { id?: string; name: string; kind: "income" | "expense"; monthlyBudget?: string | number | null }) {
  const name = input.name.trim().slice(0, 40);
  if (!name) return { error: "Give the category a name." };
  const budget = input.monthlyBudget === "" || input.monthlyBudget === null || input.monthlyBudget === undefined ? null : parseAmount(input.monthlyBudget);
  const data = { name, kind: input.kind === "income" ? "income" : "expense", monthlyBudget: budget && !Number.isNaN(budget) ? budget : null };
  if (input.id) await db.budgetCategory.update({ where: { id: input.id }, data });
  else await db.budgetCategory.create({ data });
  refresh();
  return { ok: true };
}

export async function deleteCategory(id: string) {
  const used = await db.transaction.count({ where: { categoryId: id } });
  if (used > 0) return { error: `This category has ${used} transactions. Move or delete them first.` };
  await db.budgetCategory.delete({ where: { id } }).catch(() => null);
  refresh();
  return { ok: true };
}

export async function saveSavingsGoal(input: { id?: string; name: string; target: string | number; saved?: string | number; deadline?: string | null }) {
  const name = input.name.trim().slice(0, 60);
  const target = parseAmount(input.target);
  const saved = input.saved === undefined || input.saved === "" ? 0 : parseAmount(input.saved);
  if (!name || !target || Number.isNaN(target)) return { error: "Name and target are required." };
  const data = { name, target, saved: Number.isNaN(saved) ? 0 : saved, deadline: input.deadline && isDay(input.deadline) ? input.deadline : null };
  if (input.id) await db.savingsGoal.update({ where: { id: input.id }, data });
  else await db.savingsGoal.create({ data });
  refresh();
  return { ok: true };
}

export async function addToSavingsGoal(id: string, amount: string | number) {
  const value = parseAmount(amount);
  if (!value || Number.isNaN(value)) return { error: "Enter an amount." };
  await db.savingsGoal.update({ where: { id }, data: { saved: { increment: value } } });
  refresh();
  return { ok: true };
}

export async function deleteSavingsGoal(id: string) {
  await db.savingsGoal.delete({ where: { id } }).catch(() => null);
  refresh();
}
