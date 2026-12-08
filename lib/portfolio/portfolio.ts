import "server-only";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { eurRate, getStockQuote } from "./quotes";

export type Position = {
  id: string;
  symbol: string;
  name: string;
  quantity: number;
  avgPrice: number;
  currency: string;
  price: number | null; // in the holding's currency
  dayChangePct: number | null;
  valueEur: number | null;
  costEur: number | null;
  gainEur: number | null;
  gainPct: number | null;
  dayGainEur: number | null;
  weight: number; // 0-100 share of the total value
  closes: number[];
};

export type PortfolioView = {
  positions: Position[];
  valueEur: number;
  costEur: number;
  gainEur: number;
  gainPct: number;
  dayGainEur: number;
  dayGainPct: number;
  missingPrices: string[];
  history: { label: string; value: number }[];
};

/** Holdings with live prices, all converted to euro. Saves today's total for the history chart. */
export async function getPortfolio(): Promise<PortfolioView> {
  const holdings = await db.holding.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const currencies = [...new Set(holdings.map((h) => h.currency))];
  const [quotes, rates] = await Promise.all([
    Promise.all(holdings.map((h) => getStockQuote(h.symbol))),
    Promise.all(currencies.map(async (c) => [c, await eurRate(c)] as const)),
  ]);
  const rate = Object.fromEntries(rates) as Record<string, number | null>;

  const positions: Position[] = holdings.map((h, i) => {
    const q = quotes[i];
    const r = rate[h.currency];
    // The price comes in the exchange's currency; if that differs from the holding's, convert via EUR.
    let price: number | null = q?.price ?? null;
    let prev: number | null = q?.prevClose ?? null;
    if (q && q.currency !== h.currency) {
      const from = rate[q.currency] ?? null;
      if (from && r) {
        price = (q.price / from) * r;
        prev = (q.prevClose / from) * r;
      } else {
        price = prev = null;
      }
    }
    const costEur = r ? (h.quantity * h.avgPrice) / r : null;
    const valueEur = price !== null && r ? (h.quantity * price) / r : null;
    const dayGainEur = price !== null && prev !== null && r ? (h.quantity * (price - prev)) / r : null;
    return {
      id: h.id,
      symbol: h.symbol,
      name: h.name ?? q?.name ?? h.symbol,
      quantity: h.quantity,
      avgPrice: h.avgPrice,
      currency: h.currency,
      price,
      dayChangePct: price !== null && prev ? ((price - prev) / prev) * 100 : null,
      valueEur,
      costEur,
      gainEur: valueEur !== null && costEur !== null ? valueEur - costEur : null,
      gainPct: valueEur !== null && costEur ? ((valueEur - costEur) / costEur) * 100 : null,
      dayGainEur,
      weight: 0,
      closes: q?.closes ?? [],
    };
  });

  const priced = positions.filter((p) => p.valueEur !== null);
  const valueEur = priced.reduce((s, p) => s + p.valueEur!, 0);
  const costEur = priced.reduce((s, p) => s + (p.costEur ?? 0), 0);
  const dayGainEur = priced.reduce((s, p) => s + (p.dayGainEur ?? 0), 0);
  for (const p of positions) p.weight = p.valueEur && valueEur ? (p.valueEur / valueEur) * 100 : 0;

  const today = todayKey();
  if (holdings.length && priced.length === holdings.length) {
    await db.portfolioSnapshot.upsert({ where: { day: today }, create: { day: today, valueEur, costEur }, update: { valueEur, costEur } });
  }
  const snaps = await db.portfolioSnapshot.findMany({ orderBy: { day: "asc" }, take: 400 });

  return {
    positions,
    valueEur,
    costEur,
    gainEur: valueEur - costEur,
    gainPct: costEur ? ((valueEur - costEur) / costEur) * 100 : 0,
    dayGainEur,
    dayGainPct: valueEur - dayGainEur ? (dayGainEur / (valueEur - dayGainEur)) * 100 : 0,
    missingPrices: positions.filter((p) => p.valueEur === null).map((p) => p.symbol),
    history: snaps.map((s) => ({ label: s.day.slice(8, 10) + "-" + s.day.slice(5, 7), value: Math.round(s.valueEur) })),
  };
}
