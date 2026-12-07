"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getStockQuote } from "@/lib/portfolio/quotes";

function refresh() {
  revalidatePath("/portfolio");
  revalidatePath("/");
}

const num = (v: string) => {
  const s = v.trim();
  // "1.234,56" (Dutch) or "1234.56"
  const n = /,\d{1,6}$/.test(s) ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

export async function saveHolding(input: { id?: string; symbol: string; quantity: string; avgPrice: string; currency?: string; name?: string }) {
  const symbol = input.symbol.trim().toUpperCase();
  if (!symbol) return { error: "Enter a ticker, e.g. AAPL or ASML.AS." };
  const quantity = num(input.quantity);
  const avgPrice = num(input.avgPrice);
  if (!(quantity > 0)) return { error: "Enter how many shares you own." };
  if (!(avgPrice >= 0)) return { error: "Enter your average buy price." };

  let currency = input.currency?.trim().toUpperCase();
  let name = input.name?.trim() || null;
  if (!input.id || !currency) {
    const q = await getStockQuote(symbol);
    if (!q) return { error: `No price found for ${symbol} on Yahoo Finance (or Yahoo could not be reached). Amsterdam shares end in .AS (ASML.AS), Frankfurt .DE, London .L.` };
    currency = currency || q.currency;
    name = name ?? q.name;
  }
  const data = { symbol, quantity, avgPrice, currency: currency || "EUR", name };
  if (input.id) await db.holding.update({ where: { id: input.id }, data });
  else await db.holding.create({ data: { ...data, sortOrder: await db.holding.count() } });
  refresh();
  return { ok: true };
}

export async function deleteHolding(id: string) {
  await db.holding.delete({ where: { id } }).catch(() => null);
  refresh();
}
