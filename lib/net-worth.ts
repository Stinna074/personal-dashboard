import "server-only";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { getPortfolio } from "@/lib/portfolio/portfolio";

// Net worth = what you own minus what you owe.
// Savings goals and the portfolio are counted by themselves; anything else (a bank account,
// a car, a study loan) you add once and update when it changes.

export type NetWorthPart = { id: string; name: string; kind: "asset" | "debt"; value: number; auto: boolean; href?: string; note?: string | null; updatedAt?: string };
export type NetWorth = { parts: NetWorthPart[]; assets: number; debts: number; total: number };

const round = (v: number) => Math.round(v * 100) / 100;

/** Pass portfolioValue when you already have it, so prices are not fetched twice. */
export async function getNetWorth(opts: { portfolioValue?: number | null; withPortfolio?: boolean } = {}): Promise<NetWorth> {
  const [items, savings, holdings] = await Promise.all([
    db.netWorthItem.findMany({ orderBy: [{ kind: "asc" }, { value: "desc" }] }),
    db.savingsGoal.aggregate({ _sum: { saved: true } }),
    db.holding.count(),
  ]);
  const parts: NetWorthPart[] = [];
  const saved = savings._sum.saved ?? 0;
  if (saved > 0) parts.push({ id: "auto:savings", name: "Savings goals", kind: "asset", value: saved, auto: true, href: "/money#savings" });
  let portfolio = opts.portfolioValue;
  if (portfolio === undefined && holdings > 0 && opts.withPortfolio !== false) portfolio = (await getPortfolio().catch(() => null))?.valueEur ?? null;
  if (portfolio) parts.push({ id: "auto:portfolio", name: "Portfolio", kind: "asset", value: portfolio, auto: true, href: "/portfolio" });
  for (const i of items) {
    parts.push({ id: i.id, name: i.name, kind: i.kind === "debt" ? "debt" : "asset", value: i.value, auto: false, note: i.note, updatedAt: i.updatedAt.toISOString() });
  }
  const assets = round(parts.filter((p) => p.kind === "asset").reduce((s, p) => s + p.value, 0));
  const debts = round(parts.filter((p) => p.kind === "debt").reduce((s, p) => s + p.value, 0));
  return { parts, assets, debts, total: round(assets - debts) };
}

/** Keeps one row per month with the latest numbers, for the chart. */
export async function saveNetWorthSnapshot(nw: NetWorth) {
  if (nw.parts.length === 0) return;
  const month = todayKey().slice(0, 7);
  await db.netWorthSnapshot.upsert({ where: { month }, create: { month, assets: nw.assets, debts: nw.debts }, update: { assets: nw.assets, debts: nw.debts } });
}

export async function netWorthHistory(months = 24) {
  const rows = await db.netWorthSnapshot.findMany({ orderBy: { month: "desc" }, take: months });
  return rows.reverse().map((r) => ({ month: r.month, total: round(r.assets - r.debts) }));
}
