import "server-only";
import { db } from "@/lib/db";

// A key result can take its current value from data you already keep elsewhere,
// so you never have to type the same number twice.
//
//   trading_pnl:<accountId>   net P&L of a trading account (all trades)
//   rule_days:<accountId>     trading days in the quarter without a broken rule
//   savings:<goalId>          amount saved for a savings goal
//   followers:tiktok          latest TikTok follower count (also linkedin)
//   videos_posted             videos marked posted in the quarter
//   habit:<habitId>           check-ins of a habit in the quarter
//   books_done                books, courses and podcasts finished in the quarter
//   focus_hours               hours of focus blocks in the quarter
//   net_worth                 latest net worth (EUR)

export type SourceOption = { value: string; label: string; group: string };

export async function keyResultSourceOptions(): Promise<SourceOption[]> {
  const [accounts, goals, habits] = await Promise.all([
    db.tradingAccount.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.savingsGoal.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.habit.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  return [
    ...accounts.map((a) => ({ value: `trading_pnl:${a.id}`, label: `Net P&L of ${a.name} ($)`, group: "Trading" })),
    ...accounts.map((a) => ({ value: `rule_days:${a.id}`, label: `Days without a broken rule on ${a.name} (this quarter)`, group: "Trading" })),
    ...goals.map((g) => ({ value: `savings:${g.id}`, label: `Saved for "${g.name}" (€)`, group: "Money" })),
    { value: "followers:tiktok", label: "TikTok followers", group: "Social" },
    { value: "followers:linkedin", label: "LinkedIn followers", group: "Social" },
    { value: "videos_posted", label: "Videos posted (this quarter)", group: "Social" },
    ...habits.map((h) => ({ value: `habit:${h.id}`, label: `Check-ins of "${h.name}" (this quarter)`, group: "Habits" })),
    { value: "books_done", label: "Books and courses finished (this quarter)", group: "Growth" },
    { value: "focus_hours", label: "Hours of focus blocks (this quarter)", group: "Growth" },
    { value: "net_worth", label: "Net worth (€)", group: "Money" },
  ];
}

function quarterRange(year: number, q: number) {
  const startMonth = (q - 1) * 3 + 1;
  const start = `${year}-${String(startMonth).padStart(2, "0")}-01`;
  const end = new Date(Date.UTC(year, startMonth + 2, 0)).toISOString().slice(0, 10);
  return { start, end };
}

async function valueFor(source: string, year: number, quarter: number): Promise<number | null> {
  const [kind, id] = source.split(":");
  const { start, end } = quarterRange(year, quarter);
  switch (kind) {
    case "trading_pnl": {
      const r = await db.trade.aggregate({ where: { accountId: id }, _sum: { pnl: true } });
      return Math.round((r._sum.pnl ?? 0) * 100) / 100;
    }
    case "rule_days": {
      const trades = await db.trade.findMany({ where: { accountId: id, day: { gte: start, lte: end } }, select: { day: true, ruleBroken: true } });
      const days = new Map<string, boolean>();
      for (const t of trades) days.set(t.day, (days.get(t.day) ?? false) || t.ruleBroken);
      return [...days.values()].filter((broken) => !broken).length;
    }
    case "savings": {
      const g = await db.savingsGoal.findUnique({ where: { id }, select: { saved: true } });
      return g ? g.saved : null;
    }
    case "followers": {
      const row = await db.socialDaily.findFirst({ where: { platform: id, followers: { not: null } }, orderBy: { day: "desc" }, select: { followers: true } });
      return row?.followers ?? null;
    }
    case "videos_posted":
      return db.contentItem.count({ where: { postedDay: { gte: start, lte: end } } });
    case "habit":
      return db.habitLog.count({ where: { habitId: id, day: { gte: start, lte: end } } });
    case "books_done":
      return db.readingItem.count({ where: { status: "done", finishedOn: { gte: start, lte: end } } });
    case "focus_hours": {
      const r = await db.focusSession.aggregate({ where: { day: { gte: start, lte: end } }, _sum: { minutes: true } });
      return Math.round(((r._sum.minutes ?? 0) / 60) * 10) / 10;
    }
    case "net_worth": {
      const last = await db.netWorthSnapshot.findFirst({ orderBy: { month: "desc" } });
      return last ? Math.round(last.assets - last.debts) : null;
    }
    default:
      return null;
  }
}

/** Refreshes the current value of every linked key result. Cheap: a few small queries. */
export async function syncKeyResults(): Promise<void> {
  const krs = await db.keyResult.findMany({
    where: { source: { not: null } },
    select: { id: true, source: true, current: true, objective: { select: { quarter: true, goal: { select: { year: true } } } } },
  });
  for (const kr of krs) {
    const value = await valueFor(kr.source!, kr.objective.goal.year, kr.objective.quarter);
    if (value !== null && value !== kr.current) await db.keyResult.update({ where: { id: kr.id }, data: { current: value } });
  }
}
