import "server-only";
import { sleepByDay } from "@/lib/health/stats";
import { syncKeyResults } from "@/lib/goals/sources";
import { db } from "@/lib/db";
import { addDays, todayKey, weekStart } from "@/lib/dates";
import { getHabits } from "@/lib/stats/habits";
import { accountStats } from "@/lib/stats/trading";
import { getAgenda } from "@/lib/calendar";
import { getEconomicCalendar } from "@/lib/market";

// Read-only views of the dashboard data, in small plain objects.
// Used by the AI assistant tools, the morning brief and the weekly review.

const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

export async function readTasks(from: string, to: string) {
  const tasks = await db.task.findMany({
    where: { day: { gte: from, lte: to } },
    orderBy: [{ day: "asc" }, { sortOrder: "asc" }],
    include: { keyResult: { select: { title: true } } },
  });
  return tasks.map((t) => ({
    day: t.day,
    title: t.title,
    done: t.done,
    top3: t.isPriority,
    timesCarriedOver: t.timesCarried || undefined,
    keyResult: t.keyResult?.title,
  }));
}

export async function readOpenTasksBefore(day: string) {
  const tasks = await db.task.findMany({ where: { day: { lt: day }, done: false }, orderBy: { day: "asc" } });
  return tasks.map((t) => ({ day: t.day, title: t.title }));
}

export async function readHabits(today = todayKey()) {
  const habits = await getHabits(today);
  return habits.map((h) => ({
    name: h.name,
    frequency: h.frequency,
    targetPerWeek: h.frequency === "weekly" ? h.targetPerWeek : undefined,
    doneToday: h.doneToday,
    doneThisWeek: h.weekCount,
    streak: `${h.streak} ${h.frequency === "weekly" ? "weeks" : "days"}`,
    last7Days: h.last7.map((d) => (d.done ? "✓" : "·")).join(""),
  }));
}

export async function readHealth(from: string, to: string) {
  const [notes, workouts, sleep] = await Promise.all([
    db.dailyNote.findMany({ where: { day: { gte: from, lte: to } }, orderBy: { day: "asc" } }),
    db.workout.findMany({ where: { day: { gte: from, lte: to } }, orderBy: { day: "asc" } }),
    sleepByDay(from, to),
  ]);
  return {
    days: notes
      .filter((n) => n.sleepHours != null || n.sleepQuality != null || n.journal || n.focus)
      .map((n) => ({
        day: n.day,
        focus: n.focus ?? undefined,
        sleepHours: sleep.get(n.day)?.hours ?? undefined,
        sleepFrom: sleep.get(n.day)?.source === "apple" ? "Apple Health" : undefined,
        sleepQuality1to5: n.sleepQuality ?? undefined,
        journal: n.journal ?? undefined,
      })),
    workouts: workouts.map((w) => ({ day: w.day, type: w.type, minutes: w.minutes ?? undefined, notes: w.notes ?? undefined })),
  };
}

export async function readTrading(from: string, to: string, today = todayKey()) {
  const accounts = await db.tradingAccount.findMany({ where: { active: true }, include: { trades: true } });
  const trades = await db.trade.findMany({
    where: { day: { gte: from, lte: to } },
    orderBy: [{ day: "asc" }, { time: "asc" }],
    include: { account: { select: { name: true } }, setup: { select: { name: true } }, mistakes: { include: { mistake: true } } },
  });
  const wins = trades.filter((t) => t.pnl > 0).length;
  const withR = trades.filter((t) => t.rMultiple != null);
  const mistakeCount = new Map<string, number>();
  for (const t of trades) for (const m of t.mistakes) mistakeCount.set(m.mistake.name, (mistakeCount.get(m.mistake.name) ?? 0) + 1);
  const setupStats = new Map<string, { trades: number; pnl: number }>();
  for (const t of trades) {
    const k = t.setup?.name ?? "No setup";
    const s = setupStats.get(k) ?? { trades: 0, pnl: 0 };
    s.trades++;
    s.pnl += t.pnl;
    setupStats.set(k, s);
  }

  return {
    currency: "USD",
    period: { from, to },
    summary: {
      trades: trades.length,
      netPnl: round(trades.reduce((s, t) => s + t.pnl, 0)),
      winRatePct: trades.length ? Math.round((wins / trades.length) * 100) : null,
      avgR: withR.length ? round(withR.reduce((s, t) => s + (t.rMultiple ?? 0), 0) / withR.length) : null,
      rulesBroken: trades.filter((t) => t.ruleBroken).length,
      mistakes: [...mistakeCount.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
      bySetup: [...setupStats.entries()].map(([setup, s]) => ({ setup, trades: s.trades, pnl: round(s.pnl) })),
    },
    accounts: accounts.map((a) => {
      const s = accountStats(a, a.trades, today);
      return {
        name: a.name,
        plan: `${a.firm} ${a.plan}`,
        balance: round(s.balance),
        netPnl: round(s.netPnl),
        todayPnl: round(s.todayPnl),
        maxLossLimitBalance: round(s.maxLossLimit),
        distanceToMaxLossLimit: round(s.distanceToMll),
        dailyLossLeft: s.dailyLossLeft == null ? "no daily loss limit" : round(s.dailyLossLeft),
        drawdownLocked: s.locked,
      };
    }),
    trades: trades.map((t) => ({
      day: t.day,
      time: t.time ?? undefined,
      account: t.account.name,
      instrument: t.instrument,
      direction: t.direction,
      setup: t.setup?.name,
      contracts: t.contracts,
      pnl: round(t.pnl),
      r: t.rMultiple ?? undefined,
      emotions: t.emotions ?? undefined,
      ruleBroken: t.ruleBroken || undefined,
      mistakes: t.mistakes.length ? t.mistakes.map((m) => m.mistake.name) : undefined,
      notes: t.notes ?? undefined,
    })),
  };
}

export async function readGoals(year = Number(todayKey().slice(0, 4))) {
  await syncKeyResults();
  const goals = await db.goal.findMany({
    where: { year },
    orderBy: { id: "asc" },
    include: { objectives: { orderBy: [{ quarter: "asc" }, { id: "asc" }], include: { keyResults: { orderBy: { id: "asc" } } } } },
  });
  return goals.map((g) => ({
    goal: g.title,
    year: g.year,
    objectives: g.objectives.map((o) => ({
      quarter: `Q${o.quarter}`,
      objective: o.title,
      keyResults: o.keyResults.map((k) => ({
        keyResult: k.title,
        current: k.current,
        target: k.target,
        start: k.startValue,
        unit: k.unit ?? undefined,
        progressPct: krProgress(k),
      })),
    })),
  }));
}

export function krProgress(k: { current: number; startValue: number; target: number }) {
  if (k.target === k.startValue) return k.current >= k.target ? 100 : 0;
  return Math.round(Math.min(Math.max((k.current - k.startValue) / (k.target - k.startValue), 0), 1) * 100);
}

export async function readMoney(month = todayKey().slice(0, 7)) {
  const [categories, transactions, goals] = await Promise.all([
    db.budgetCategory.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }] }),
    db.transaction.findMany({ where: { day: { startsWith: month } }, include: { category: true }, orderBy: { day: "asc" } }),
    db.savingsGoal.findMany({ orderBy: { name: "asc" } }),
  ]);
  const spent = new Map<string, number>();
  for (const t of transactions) spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amount);
  const income = transactions.filter((t) => t.category.kind === "income").reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter((t) => t.category.kind === "expense").reduce((s, t) => s + t.amount, 0);
  return {
    currency: "EUR",
    month,
    income: round(income),
    expenses: round(expenses),
    net: round(income - expenses),
    categories: categories.map((c) => ({
      name: c.name,
      kind: c.kind,
      budget: c.monthlyBudget ?? undefined,
      actual: round(spent.get(c.id) ?? 0),
    })),
    savingsGoals: goals.map((g) => ({
      name: g.name,
      saved: g.saved,
      target: g.target,
      progressPct: g.target ? Math.round((g.saved / g.target) * 100) : 0,
      deadline: g.deadline ?? undefined,
    })),
  };
}

export async function readBusiness() {
  const [content, projects, inbox] = await Promise.all([
    db.contentItem.findMany({ include: { account: true }, orderBy: [{ stage: "asc" }, { sortOrder: "asc" }] }),
    db.project.findMany({ orderBy: { createdAt: "asc" } }),
    db.inboxItem.findMany({ where: { processed: false }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    tiktokContent: content.map((c) => ({
      title: c.title,
      stage: c.stage,
      account: c.account?.name,
      plannedDay: c.plannedDay ?? undefined,
      postedDay: c.postedDay ?? undefined,
    })),
    projects: projects.map((p) => ({ name: p.name, status: p.status, nextAction: p.nextAction ?? undefined, deadline: p.deadline ?? undefined })),
    ideasInbox: inbox.map((i) => i.text),
  };
}

export async function readCalendar(from: string, days: number) {
  const res = await getAgenda(from, Math.min(Math.max(days, 1), 14));
  if (res.status === "not-configured") return { note: "Apple Calendar is not connected yet." };
  if (res.status === "error") return { error: res.message };
  return res.events.map((e) => ({
    day: e.day,
    time: e.allDay ? "all day" : `${e.startTime}-${e.endTime}`,
    title: e.title,
    calendar: e.calendar,
    location: e.location ?? undefined,
  }));
}

export async function readEconomicEvents(day: string) {
  const events = await getEconomicCalendar();
  if (!events) return null;
  return events.filter((e) => e.day === day).map((e) => ({ time: e.time, title: e.title, impact: e.impact }));
}

/** Everything relevant for one day; used by the morning brief. */
export async function readDaySnapshot(day: string) {
  const yesterday = addDays(day, -1);
  const [note, tasks, carried, habits, health, trading, calendar, econ, goals] = await Promise.all([
    db.dailyNote.findUnique({ where: { day } }),
    readTasks(day, day),
    readOpenTasksBefore(day),
    readHabits(day),
    readHealth(yesterday, day),
    readTrading(addDays(day, -6), day, day),
    readCalendar(day, 1),
    readEconomicEvents(day),
    readGoals(Number(day.slice(0, 4))),
  ]);
  const quarter = Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1;
  return {
    today: day,
    weekStart: weekStart(day),
    focus: note?.focus ?? null,
    tasksToday: tasks,
    unfinishedFromEarlierDays: carried,
    habits,
    sleepAndJournal: health,
    calendarToday: calendar,
    usdNewsToday: econ ?? "economic calendar not available",
    tradingLast7Days: { summary: trading.summary, accounts: trading.accounts },
    keyResultsThisQuarter: goals.flatMap((g) =>
      g.objectives.filter((o) => o.quarter === `Q${quarter}`).flatMap((o) => o.keyResults.map((k) => ({ goal: g.goal, ...k }))),
    ),
  };
}
