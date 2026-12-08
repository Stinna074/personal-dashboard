import { formatMoney } from "@/lib/format";
import "server-only";
import { shortDayLabel } from "@/lib/dates";

export const POINT_VALUE: Record<string, number> = { NQ: 20, MNQ: 2 };

type AccountLike = {
  id: string;
  name: string;
  startBalance: number;
  size: number;
  dailyLossLimit: number | null;
  maxDrawdown: number;
  drawdownType: string;
  drawdownLockAt: number | null;
};
type TradeLike = { day: string; time: string | null; pnl: number; rMultiple: number | null; createdAt: Date };

export type AccountStats = {
  balance: number;
  netPnl: number;
  trades: number;
  winRate: number; // 0-100
  avgR: number | null;
  profitFactor: number | null;
  todayPnl: number;
  maxLossLimit: number; // balance at which the account is breached
  distanceToMll: number;
  dailyLossLeft: number | null;
  locked: boolean;
  curve: { label: string; value: number }[]; // end-of-day balance per trading day
};

function sortTrades<T extends TradeLike>(trades: T[]) {
  return [...trades].sort((a, b) =>
    a.day === b.day ? (a.time ?? "").localeCompare(b.time ?? "") || a.createdAt.getTime() - b.createdAt.getTime() : a.day.localeCompare(b.day),
  );
}

export function accountStats(account: AccountLike, allTrades: TradeLike[], today: string): AccountStats {
  const trades = sortTrades(allTrades);
  const start = account.startBalance;
  let balance = start;
  let peakIntraday = start;
  let peakEod = start;
  const curve: { label: string; value: number }[] = [];

  // Walk through the trades day by day to follow the trailing drawdown.
  const days = [...new Set(trades.map((t) => t.day))];
  for (const day of days) {
    for (const t of trades.filter((x) => x.day === day)) {
      balance += t.pnl;
      peakIntraday = Math.max(peakIntraday, balance);
    }
    // Today's close isn't final yet, so it doesn't move the end-of-day high.
    if (day < today) peakEod = Math.max(peakEod, balance);
    curve.push({ label: shortDayLabel(day), value: Math.round(balance) });
  }

  let mll: number;
  if (account.drawdownType === "static") mll = start - account.maxDrawdown;
  else if (account.drawdownType === "trailing") mll = peakIntraday - account.maxDrawdown;
  else mll = peakEod - account.maxDrawdown;
  let locked = false;
  if (account.drawdownType !== "static" && account.drawdownLockAt !== null && mll >= account.drawdownLockAt) {
    mll = account.drawdownLockAt;
    locked = true;
  }

  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl < 0);
  const rs = trades.map((t) => t.rMultiple).filter((r): r is number => r !== null);
  const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const todayPnl = trades.filter((t) => t.day === today).reduce((s, t) => s + t.pnl, 0);

  return {
    balance,
    netPnl: balance - start,
    trades: trades.length,
    winRate: trades.length ? Math.round((wins.length / trades.length) * 100) : 0,
    avgR: rs.length ? Math.round((rs.reduce((s, r) => s + r, 0) / rs.length) * 100) / 100 : null,
    profitFactor: grossLoss ? Math.round((grossWin / grossLoss) * 100) / 100 : grossWin ? null : null,
    todayPnl,
    maxLossLimit: mll,
    distanceToMll: balance - mll,
    dailyLossLeft: account.dailyLossLimit !== null ? account.dailyLossLimit + Math.min(todayPnl, 0) : null,
    locked,
    curve: [{ label: "Start", value: Math.round(start) }, ...curve],
  };
}

/** Cumulative P&L per day across any set of trades. */
export function pnlCurve(allTrades: TradeLike[]) {
  const trades = sortTrades(allTrades);
  let total = 0;
  const out: { label: string; value: number }[] = [];
  for (const day of [...new Set(trades.map((t) => t.day))]) {
    total += trades.filter((t) => t.day === day).reduce((s, t) => s + t.pnl, 0);
    out.push({ label: shortDayLabel(day), value: Math.round(total) });
  }
  return out;
}

export function money(v: number, opts: { sign?: boolean; currency?: "USD" | "EUR" } = {}) {
  return formatMoney(v, opts.currency ?? "USD", { sign: opts.sign, maxDecimals: Math.abs(v) >= 1000 ? 0 : 2 });
}

export type LimitWarning = { account: string; kind: "drawdown" | "daily"; left: number; limit: number; breached: boolean };

/** Warns when 25% or less is left of the max drawdown or the daily loss limit. */
export function limitWarnings(account: AccountLike & { active?: boolean }, stats: AccountStats): LimitWarning[] {
  const out: LimitWarning[] = [];
  if (account.active === false) return out;
  if (!stats.locked && stats.distanceToMll <= account.maxDrawdown * 0.25) {
    out.push({ account: account.name, kind: "drawdown", left: stats.distanceToMll, limit: account.maxDrawdown, breached: stats.distanceToMll <= 0 });
  }
  if (account.dailyLossLimit && stats.dailyLossLeft !== null && stats.dailyLossLeft <= account.dailyLossLimit * 0.25) {
    out.push({ account: account.name, kind: "daily", left: stats.dailyLossLeft, limit: account.dailyLossLimit, breached: stats.dailyLossLeft <= 0 });
  }
  return out;
}

/** All warnings for the active accounts (for Today). */
export async function currentLimitWarnings(today: string): Promise<LimitWarning[]> {
  const { db } = await import("@/lib/db");
  const accounts = await db.tradingAccount.findMany({ where: { active: true } });
  if (!accounts.length) return [];
  const trades = await db.trade.findMany({ where: { accountId: { in: accounts.map((a) => a.id) } }, select: { accountId: true, day: true, time: true, pnl: true, rMultiple: true, createdAt: true } });
  return accounts.flatMap((a) => limitWarnings(a, accountStats(a, trades.filter((t) => t.accountId === a.id), today)));
}
