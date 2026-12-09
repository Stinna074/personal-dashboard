import "server-only";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { db } from "@/lib/db";
import { addDays, dayKey } from "@/lib/dates";
import { backupDir, copyDatabase } from "@/lib/backup";

// Finds the demo rows that `npm run setup` added (prisma/seed.ts), so they can be removed
// without touching what you entered yourself. A row only counts as demo when it matches the
// seed's exact content AND was created in the same few minutes as the rest of that demo set.

const WINDOW_MS = 5 * 60 * 1000;

// Each list holds the current example data and, further down, older versions of it,
// so example data from an earlier install can still be removed.
export const SEED_TASKS = [
  "Plan the week ahead",
  "Call the dentist for a check-up",
  "Pay the energy bill",
  "Tidy the desk",
  "Book a table for Saturday",
  "Sort old clothes for donation",
  "Renew the library card",
  "Pre-market prep: mark NQ levels and daily bias",
  "Film 2 TikToks for this week",
  "Send invoice to client",
  "Review last week's trades",
  "30 min workout",
  "Plan tomorrow before 21:00",
  "Reply to accountant about BTW",
  "Write script for product video",
  "Check prop firm payout rules",
  "Check Lucid payout rules", // older example data
];
const SEED_FOCUS = ["Finish the most important task before lunch", "Only A+ setups during the NY session"];
const SEED_HABITS = [
  "Drink 2 litres of water",
  "Plan tomorrow the evening before",
  "Pre-market prep before 15:30",
  "Trading journal after the session",
  "Workout 30 min",
  "Read 20 minutes",
  "No phone the first hour",
  "In bed by 23:00",
  "Weekly review (Sunday)",
  "Strength training",
];
const SEED_DONE_ON_SEED_DAY = ["Drink 2 litres of water", "Pre-market prep before 15:30", "Read 20 minutes"];
const SEED_JOURNALS = [
  "Good day. Did the hardest task first and felt calm all afternoon.",
  "Too much screen time tonight. The phone stays out of the bedroom tomorrow.",
  "Productive day, finished the big report.",
  "Good session. Waited for the sweep of the London high before entering, felt calm.",
  "Overtraded after the first loss. Need to stop after one red trade.",
  "Productive day, finished the product video script.",
  "Low energy, slept badly. Kept it simple and only did the essentials.",
];
const SEED_WORKOUT_NOTES = ["Push day", "Easy pace"];
const SEED_TRADE_NOTES = ["Waited for displacement and entered on the FVG.", "Entered without confirmation.", "Valid setup, just didn't work."];
const SEED_VIDEOS = [
  "3 tips to plan your week in 10 minutes",
  "A day in my life",
  "My desk setup (60 sec)",
  "My morning routine",
  "Why I write a journal every day",
  "What one year of saving taught me",
  "3 mistakes I made in my first prop firm challenge",
  "Day in the life of a Dutch day trader",
  "What is a Silver Bullet setup? (60 sec)",
  "My morning routine before the NY open",
  "Why I journal every trade",
  "Funded payout reaction",
];
const SEED_PROJECTS = ["Webshop relaunch", "Online course (mini)", "Freelance client website", "Trading course (mini)"];
const SEED_INBOX = ["Video series: 30 days of better habits", "Ask the accountant about the tax return", "Try a standing desk", "TikTok series: 30 days of funded trading", "Ask accountant about BV vs eenmanszaak"];
const SEED_TX_NOTES = ["Salary", "Freelance job", "Sold something online", "Health + home insurance", "Netflix, Spotify", "Supermarket", "Weekend away", "Client invoices", "Prop firm payout", "Lucid payout", "Creator rewards", "Rent", "Zorg + inboedel", "Netflix, Spotify, TradingView", "Gym", "Albert Heijn", "Fuel", "Evaluation account"];
const SEED_SAVINGS = [
  { name: "Emergency fund (6 months)", target: 12000 },
  { name: "New car", target: 8000 },
  { name: "Holiday", target: 2500 },
  { name: "Trading buffer", target: 3000 },
];
const SEED_GOALS = ["Get fitter and sleep better", "Read more and keep learning", "Become a consistently profitable funded trader", "Grow TikTok into a real side income", "Build a solid financial base"];

export type DemoGroupKey = "tasks" | "habitLogs" | "health" | "trades" | "content" | "money" | "savings" | "goals";

export type DemoGroup = {
  key: DemoGroupKey;
  label: string;
  explain: string;
  count: number;
  sample: string[];
  defaultOn: boolean;
};

/** Rows created within a few minutes of the first one (one seed run). */
function inWindow<T extends { createdAt: Date }>(rows: T[]): T[] {
  if (!rows.length) return [];
  const first = Math.min(...rows.map((r) => r.createdAt.getTime()));
  return rows.filter((r) => r.createdAt.getTime() - first <= WINDOW_MS);
}

async function collect() {
  // Tasks
  const taskRows = await db.task.findMany({ where: { title: { in: SEED_TASKS } }, orderBy: { createdAt: "asc" } });
  const tasks = inWindow(taskRows);
  const taskSeedDay = tasks.length ? dayKey(tasks[0].createdAt) : null;

  // Habit check-ins from before you started (the seed back-filled 60 days)
  const habits = await db.habit.findMany({ where: { name: { in: SEED_HABITS } }, select: { id: true, name: true, createdAt: true } });
  const seededHabits = inWindow(habits);
  const habitSeedDay = seededHabits.length ? dayKey(seededHabits[0].createdAt) : null;
  const habitLogIds: string[] = [];
  if (habitSeedDay) {
    for (const h of seededHabits) {
      const logs = await db.habitLog.findMany({
        where: { habitId: h.id, day: SEED_DONE_ON_SEED_DAY.includes(h.name) ? { lte: habitSeedDay } : { lt: habitSeedDay } },
        select: { id: true },
      });
      habitLogIds.push(...logs.map((l) => l.id));
    }
  }

  // Sleep, journal and workouts (14 days up to the seed day)
  const workouts = inWindow(await db.workout.findMany({ where: { notes: { in: SEED_WORKOUT_NOTES } }, orderBy: { createdAt: "asc" } }));
  const healthSeedDay = workouts.length ? dayKey(workouts[0].createdAt) : habitSeedDay;
  const notes = healthSeedDay
    ? await db.dailyNote.findMany({ where: { day: { gte: addDays(healthSeedDay, -13), lte: healthSeedDay }, sleepHours: { not: null } } })
    : [];

  // Trades
  const trades = inWindow(await db.trade.findMany({ where: { notes: { in: SEED_TRADE_NOTES }, instrument: "MNQ" }, orderBy: { createdAt: "asc" } }));

  // Business and content
  const videos = inWindow(await db.contentItem.findMany({ where: { title: { in: SEED_VIDEOS } }, orderBy: { createdAt: "asc" } }));
  const projects = inWindow(await db.project.findMany({ where: { name: { in: SEED_PROJECTS } }, orderBy: { createdAt: "asc" } }));
  const inbox = inWindow(await db.inboxItem.findMany({ where: { text: { in: SEED_INBOX } }, orderBy: { createdAt: "asc" } }));

  // Money transactions: one createMany, so they share a timestamp
  const txAll = await db.transaction.findMany({ orderBy: { createdAt: "asc" }, include: { category: { select: { name: true } } } });
  const txSeed = inWindow(txAll.filter((t) => t.note === null || SEED_TX_NOTES.includes(t.note)));
  const firstTx = txSeed[0]?.createdAt.getTime();
  const transactions = firstTx ? txSeed.filter((t) => Math.abs(t.createdAt.getTime() - firstTx) < 10_000) : [];

  // Optional: demo savings goals and goals (they may have become your own)
  const savings = (await db.savingsGoal.findMany()).filter((g) => SEED_SAVINGS.some((s) => s.name === g.name && s.target === g.target));
  const goals = await db.goal.findMany({ where: { title: { in: SEED_GOALS } }, select: { id: true, title: true } });

  return { tasks, taskSeedDay, habitLogIds, habitSeedDay, workouts, notes, trades, videos, projects, inbox, transactions, savings, goals };
}

export async function findDemoData(): Promise<DemoGroup[]> {
  const d = await collect();
  const groups: DemoGroup[] = [
    {
      key: "tasks",
      label: "Demo tasks",
      explain: "The example tasks and the example focus line.",
      count: d.tasks.length,
      sample: d.tasks.map((t) => t.title),
      defaultOn: true,
    },
    {
      key: "habitLogs",
      label: "Demo habit check-ins",
      explain: d.habitSeedDay ? `Made-up check-ins dated before you started (before ${d.habitSeedDay.split("-").reverse().join("-")}). Your habits themselves stay.` : "Made-up check-ins. Your habits themselves stay.",
      count: d.habitLogIds.length,
      sample: [],
      defaultOn: true,
    },
    {
      key: "health",
      label: "Demo sleep, journal and workouts",
      explain: "14 days of made-up sleep hours, sleep quality, journal lines and workouts.",
      count: d.notes.length + d.workouts.length,
      sample: [...d.notes.map((n) => `Sleep ${n.day.split("-").reverse().join("-")}`).slice(0, 4), ...d.workouts.map((w) => `${w.type} ${w.day.split("-").reverse().join("-")}`).slice(0, 4)],
      defaultOn: true,
    },
    {
      key: "trades",
      label: "Demo trades",
      explain: "The made-up MNQ trades. Your trading account, setups and mistakes lists stay.",
      count: d.trades.length,
      sample: d.trades.slice(0, 6).map((t) => `${t.day.split("-").reverse().join("-")} ${t.direction} ${t.contracts}× MNQ, ${t.pnl >= 0 ? "+" : "−"}$${Math.abs(t.pnl)}`),
      defaultOn: true,
    },
    {
      key: "content",
      label: "Demo videos, projects and ideas",
      explain: "Example TikTok videos, side projects and inbox ideas.",
      count: d.videos.length + d.projects.length + d.inbox.length,
      sample: [...d.videos.map((v) => v.title), ...d.projects.map((p) => p.name), ...d.inbox.map((i) => i.text)],
      defaultOn: true,
    },
    {
      key: "money",
      label: "Demo income and expenses",
      explain: "4 months of made-up transactions. Your categories and budgets stay.",
      count: d.transactions.length,
      sample: d.transactions.slice(0, 6).map((t) => `${t.day.split("-").reverse().join("-")} ${t.category.name} €${t.amount.toLocaleString("nl-NL")}`),
      defaultOn: true,
    },
    {
      key: "savings",
      label: "Demo savings goals",
      explain: "Emergency fund, New car and Trading buffer with made-up amounts. Off by default, in case you use them.",
      count: d.savings.length,
      sample: d.savings.map((g) => `${g.name}: €${g.saved.toLocaleString("nl-NL")} of €${g.target.toLocaleString("nl-NL")}`),
      defaultOn: false,
    },
    {
      key: "goals",
      label: "Demo goals",
      explain: "The 3 example yearly goals with their objectives and key results. Off by default, in case you use them.",
      count: d.goals.length,
      sample: d.goals.map((g) => g.title),
      defaultOn: false,
    },
  ];
  return groups.filter((g) => g.count > 0);
}

/** Makes a backup, then deletes the chosen demo groups. Returns the backup file. */
export async function removeDemoData(keys: DemoGroupKey[]): Promise<{ backup: string; removed: number }> {
  const dir = backupDir();
  await mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, "");
  const backup = path.join(dir, `before-demo-removal-${stamp}.db`);
  await copyDatabase(backup);

  const d = await collect();
  const want = new Set(keys);
  let removed = 0;

  if (want.has("tasks")) {
    removed += (await db.task.deleteMany({ where: { id: { in: d.tasks.map((t) => t.id) } } })).count;
    if (d.taskSeedDay) await db.dailyNote.updateMany({ where: { day: d.taskSeedDay, focus: { in: SEED_FOCUS } }, data: { focus: null } });
  }
  if (want.has("habitLogs")) removed += (await db.habitLog.deleteMany({ where: { id: { in: d.habitLogIds } } })).count;
  if (want.has("health")) {
    removed += (await db.workout.deleteMany({ where: { id: { in: d.workouts.map((w) => w.id) } } })).count;
    for (const n of d.notes) {
      await db.dailyNote.update({
        where: { day: n.day },
        data: { sleepHours: null, sleepQuality: null, ...(n.journal && SEED_JOURNALS.includes(n.journal) ? { journal: null } : {}) },
      });
      removed++;
    }
  }
  if (want.has("trades")) {
    removed += (await db.trade.deleteMany({ where: { id: { in: d.trades.map((t) => t.id) } } })).count;
    // The example account goes too, once it has no trades left.
    const example = await db.tradingAccount.findFirst({ where: { name: "Example prop account (25K)", firm: "Example firm" }, select: { id: true } });
    if (example && (await db.trade.count({ where: { accountId: example.id } })) === 0) await db.tradingAccount.delete({ where: { id: example.id } }).catch(() => null);
  }
  if (want.has("content")) {
    removed += (await db.contentItem.deleteMany({ where: { id: { in: d.videos.map((v) => v.id) } } })).count;
    removed += (await db.project.deleteMany({ where: { id: { in: d.projects.map((p) => p.id) } } })).count;
    removed += (await db.inboxItem.deleteMany({ where: { id: { in: d.inbox.map((i) => i.id) } } })).count;
  }
  if (want.has("money")) removed += (await db.transaction.deleteMany({ where: { id: { in: d.transactions.map((t) => t.id) } } })).count;
  if (want.has("savings")) removed += (await db.savingsGoal.deleteMany({ where: { id: { in: d.savings.map((g) => g.id) } } })).count;
  if (want.has("goals")) removed += (await db.goal.deleteMany({ where: { id: { in: d.goals.map((g) => g.id) } } })).count;

  // The demo is gone, so `npm run setup` must not put it back in the tables that are now empty.
  await db.setting.upsert({ where: { key: "demoRemoved" }, create: { key: "demoRemoved", value: new Date().toISOString() }, update: { value: new Date().toISOString() } });
  return { backup, removed };
}

/** Quick check for the Today banner: is example data still mixed in? */
export async function hasDemoData(): Promise<boolean> {
  if (await db.setting.findUnique({ where: { key: "demoRemoved" } })) return false;
  const [trades, tx, tasks] = await Promise.all([
    db.trade.count({ where: { notes: { in: SEED_TRADE_NOTES } } }),
    db.transaction.count({ where: { note: { in: SEED_TX_NOTES } } }),
    db.task.count({ where: { title: { in: SEED_TASKS } } }),
  ]);
  return trades + tx + tasks > 0;
}
