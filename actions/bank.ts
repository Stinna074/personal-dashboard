"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { matchKey, parseAbnTxt } from "@/lib/money/abn";
import { guessCategory } from "@/lib/money/categorize";
import { findBookedFixedCost } from "@/lib/money/fixed";

export type ImportRow = {
  key: string;
  day: string;
  amount: number; // negative = money out
  counterparty: string;
  description: string;
  categoryId: string | null; // null = skip
  why: "remembered" | "fixed" | "guess" | "none" | "skip";
  fixedCost: string | null; // name of the fixed cost this pays, if already booked
};

const SKIPPED = "bankImportSkipped";
const MAX_SKIPPED = 5000;

async function skippedKeys(): Promise<string[]> {
  const row = await db.setting.findUnique({ where: { key: SKIPPED } });
  try {
    return row ? (JSON.parse(row.value) as string[]) : [];
  } catch {
    return [];
  }
}

/** Step 1: read the file and suggest a category for each new line. Nothing is saved yet. */
export async function previewBankFile(text: string): Promise<{ rows: ImportRow[]; already: number; skipped: number; error?: string }> {
  if (text.length > 5_000_000) return { rows: [], already: 0, skipped: 0, error: "That file is too big. Download a shorter period." };
  const { lines, skipped } = parseAbnTxt(text);
  if (!lines.length) {
    return { rows: [], already: 0, skipped, error: "No ABN AMRO transactions found. In ABN AMRO choose Download transactions with the format TXT." };
  }
  const [existing, skippedBefore, rules, categories] = await Promise.all([
    db.transaction.findMany({ where: { importKey: { in: lines.map((l) => l.key) } }, select: { importKey: true } }),
    skippedKeys(),
    db.categoryRule.findMany(),
    db.budgetCategory.findMany({ select: { id: true, name: true, kind: true } }),
  ]);
  const done = new Set([...existing.map((e) => e.importKey!), ...skippedBefore]);
  const ruleFor = new Map(rules.map((r) => [r.match, r.categoryId]));

  const rows: ImportRow[] = [];
  for (const l of lines) {
    if (done.has(l.key)) continue;
    const base = { key: l.key, day: l.day, amount: l.amount, counterparty: l.counterparty, description: l.description };
    const fixed = await findBookedFixedCost(l);
    if (fixed?.tx) {
      rows.push({ ...base, categoryId: fixed.cost.categoryId, why: "fixed", fixedCost: fixed.cost.name });
      continue;
    }
    const mk = matchKey(l.counterparty);
    if (mk && ruleFor.has(mk)) {
      const cat = ruleFor.get(mk)!;
      // A remembered income category is no use for money going out (and the other way round).
      const kind = categories.find((c) => c.id === cat)?.kind;
      if (cat === null) {
        rows.push({ ...base, categoryId: null, why: "skip", fixedCost: null });
        continue;
      }
      if (kind === (l.amount < 0 ? "expense" : "income")) {
        rows.push({ ...base, categoryId: cat, why: "remembered", fixedCost: null });
        continue;
      }
    }
    const guess = guessCategory(`${l.counterparty} ${l.raw}`, l.amount, categories);
    rows.push({ ...base, categoryId: guess, why: guess ? "guess" : "none", fixedCost: null });
  }
  rows.sort((a, b) => b.day.localeCompare(a.day));
  return { rows, already: lines.length - rows.length, skipped };
}

/** Step 2: save the lines you approved, and remember your category per shop or person. */
export async function importBankRows(rows: ImportRow[]) {
  const categories = await db.budgetCategory.findMany({ select: { id: true, kind: true } });
  const kindOf = new Map(categories.map((c) => [c.id, c.kind]));
  let added = 0;
  let linked = 0;
  const skipped: string[] = [];

  for (const r of rows.slice(0, 5000)) {
    if (!/^abn:[0-9a-f]{32}:\d+$/.test(r.key) || !/^\d{4}-\d{2}-\d{2}$/.test(r.day) || !Number.isFinite(r.amount)) continue;
    const mk = matchKey(r.counterparty);
    if (r.categoryId === null) {
      skipped.push(r.key);
      if (mk && r.why !== "skip") await db.categoryRule.upsert({ where: { match: mk }, create: { match: mk, categoryId: null }, update: { categoryId: null } });
      continue;
    }
    if (!kindOf.has(r.categoryId)) continue;
    if (await db.transaction.findUnique({ where: { importKey: r.key } })) continue;

    const fixed = r.why === "fixed" ? await findBookedFixedCost(r) : null;
    if (fixed?.tx) {
      await db.transaction.update({ where: { id: fixed.tx.id }, data: { importKey: r.key, counterparty: r.counterparty.slice(0, 120), day: r.day, amount: Math.abs(r.amount), categoryId: r.categoryId } });
      linked++;
    } else {
      await db.transaction.create({
        data: { day: r.day, amount: Math.abs(r.amount), categoryId: r.categoryId, counterparty: r.counterparty.slice(0, 120), note: r.description.slice(0, 140) || null, importKey: r.key },
      });
      added++;
    }
    if (mk && r.why !== "fixed") await db.categoryRule.upsert({ where: { match: mk }, create: { match: mk, categoryId: r.categoryId }, update: { categoryId: r.categoryId } });
  }

  if (skipped.length) {
    const all = [...(await skippedKeys()), ...skipped].slice(-MAX_SKIPPED);
    const value = JSON.stringify(all);
    await db.setting.upsert({ where: { key: SKIPPED }, create: { key: SKIPPED, value }, update: { value } });
  }
  revalidatePath("/money");
  revalidatePath("/");
  return { added, linked, skipped: skipped.length };
}

/** Forget a remembered category (from the list on the Money page). */
export async function deleteCategoryRule(id: string) {
  await db.categoryRule.delete({ where: { id } }).catch(() => null);
  revalidatePath("/money");
}
