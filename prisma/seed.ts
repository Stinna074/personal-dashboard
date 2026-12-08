// Demo data so you can try the dashboard right away.
// Run with: npm run db:seed
// Each section only adds data when that part of the database is still empty,
// so running it again never overwrites what you entered yourself.
import { config } from "dotenv";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../lib/generated/prisma/client";
import { addDays, todayKey, weekStart } from "../lib/dates";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" }),
});

async function seedToday() {
  if ((await db.task.count()) > 0) return console.log("• Tasks: already have data, skipped");
  const today = todayKey();
  const yesterday = addDays(today, -1);

  const todayTasks = [
    { title: "Pre-market prep: mark NQ levels and daily bias", isPriority: true },
    { title: "Film 2 TikToks for this week", isPriority: true },
    { title: "Send invoice to client", isPriority: true },
    { title: "Review last week's trades" },
    { title: "30 min workout" },
    { title: "Plan tomorrow before 21:00" },
  ];
  await db.task.createMany({
    data: todayTasks.map((t, i) => ({ title: t.title, day: today, isPriority: t.isPriority ?? false, sortOrder: i })),
  });

  // Unfinished tasks from yesterday, so you can try "carry over".
  await db.task.createMany({
    data: [
      { title: "Reply to accountant about BTW", day: yesterday, sortOrder: 0 },
      { title: "Write script for product video", day: yesterday, sortOrder: 1 },
      { title: "Check Lucid payout rules", day: yesterday, sortOrder: 2, done: true, doneAt: new Date() },
    ],
  });

  await db.dailyNote.upsert({
    where: { day: today },
    create: { day: today, focus: "Only A+ setups during the NY session" },
    update: {},
  });
  console.log("• Tasks: added demo tasks for today and yesterday");
}

// Small deterministic random generator, so the demo looks the same every time.
function random(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

async function seedHabits() {
  if ((await db.habit.count()) > 0) return console.log("• Habits: already have data, skipped");
  const today = todayKey();
  const rnd = random(42);

  const daily = [
    { name: "Pre-market prep before 15:30", chance: 0.85, streak: 9 },
    { name: "Trading journal after the session", chance: 0.7, streak: 3 },
    { name: "Workout 30 min", chance: 0.6, streak: 0 },
    { name: "Read 20 minutes", chance: 0.65, streak: 5 },
    { name: "No phone the first hour", chance: 0.5, streak: 2 },
    { name: "In bed by 23:00", chance: 0.6, streak: 1 },
  ];
  const doneToday = new Set(["Pre-market prep before 15:30", "Read 20 minutes"]);

  let order = 0;
  for (const h of daily) {
    const habit = await db.habit.create({ data: { name: h.name, frequency: "daily", targetPerWeek: 7, sortOrder: order++ } });
    const days: string[] = [];
    for (let i = 60; i >= 1; i--) {
      const day = addDays(today, -i);
      // Guarantee the recent streak, and a miss just before it.
      if (i <= h.streak) days.push(day);
      else if (i === h.streak + 1) continue;
      else if (rnd() < h.chance) days.push(day);
    }
    if (doneToday.has(h.name)) days.push(today);
    await db.habitLog.createMany({ data: days.map((day) => ({ habitId: habit.id, day })) });
  }

  // Weekly habits
  const review = await db.habit.create({ data: { name: "Weekly review (Sunday)", frequency: "weekly", targetPerWeek: 1, sortOrder: order++ } });
  const strength = await db.habit.create({ data: { name: "Strength training", frequency: "weekly", targetPerWeek: 3, sortOrder: order++ } });
  const thisMonday = weekStart(today);
  const reviewDays: string[] = [];
  const strengthDays: string[] = [];
  for (let w = 1; w <= 8; w++) {
    const monday = addDays(thisMonday, -7 * w);
    if (w !== 5) reviewDays.push(addDays(monday, 6)); // missed one Sunday
    for (const offset of [0, 2, 4]) if (rnd() < 0.85) strengthDays.push(addDays(monday, offset));
  }
  await db.habitLog.createMany({ data: reviewDays.map((day) => ({ habitId: review.id, day })) });
  await db.habitLog.createMany({ data: strengthDays.map((day) => ({ habitId: strength.id, day })) });
  console.log("• Habits: added 6 daily and 2 weekly habits with 60 days of history");
}

async function seedHealth() {
  const hasSleep = await db.dailyNote.count({ where: { sleepHours: { not: null } } });
  if ((await db.workout.count()) > 0 || hasSleep > 0) return console.log("• Health log: already have data, skipped");
  const today = todayKey();
  const rnd = random(7);
  const journals = [
    "Good session. Waited for the sweep of the London high before entering, felt calm.",
    "Overtraded after the first loss. Need to stop after one red trade.",
    "Productive day, finished the product video script.",
    "Low energy, slept badly. Kept it simple and only did the essentials.",
  ];
  for (let i = 13; i >= 0; i--) {
    const day = addDays(today, -i);
    const sleepHours = Math.round((6 + rnd() * 2.5) * 2) / 2;
    const sleepQuality = Math.min(5, Math.max(1, Math.round(sleepHours - 3 + (rnd() - 0.5))));
    const journal = i > 0 && i % 3 === 0 ? journals[(i / 3) % journals.length] : null;
    await db.dailyNote.upsert({
      where: { day },
      create: { day, sleepHours, sleepQuality, journal },
      update: { sleepHours, sleepQuality, ...(journal ? { journal } : {}) },
    });
    if (i > 0 && rnd() < 0.55) {
      const type = rnd() < 0.6 ? "Gym" : "Run";
      await db.workout.create({
        data: { day, type, minutes: type === "Gym" ? 60 : 30, notes: type === "Gym" ? "Push day" : "Easy pace" },
      });
    }
  }
  console.log("• Health log: added 14 days of sleep, journal entries and workouts");
}

async function seedTrading() {
  if ((await db.tradingAccount.count()) > 0) return console.log("• Trading: already have data, skipped");
  const today = todayKey();
  const rnd = random(2026);
  // Lucid 25K Flex rules (public info, Dec 2026). Check yours and edit them in the app.
  const account = await db.tradingAccount.create({
    data: {
      name: "Lucid 25K Flex",
      firm: "Lucid",
      plan: "25K Flex",
      size: 25000,
      startBalance: 25000,
      dailyLossLimit: null,
      maxDrawdown: 1000,
      drawdownType: "eod_trailing",
      drawdownLockAt: 25100,
    },
  });
  const setupNames = ["Silver Bullet", "FVG entry", "Liquidity sweep + MSS", "OTE retracement", "Breaker block"];
  const setups = await Promise.all(setupNames.map((name) => db.setup.create({ data: { name } })));
  const mistakeNames = ["FOMO entry", "Moved stop loss", "Overtrading", "Revenge trade", "Traded during news", "No clear bias", "Took profit too early"];
  const mistakes = await Promise.all(mistakeNames.map((name) => db.mistake.create({ data: { name } })));

  let created = 0;
  for (let i = 30; i >= 1; i--) {
    const day = addDays(today, -i);
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6 || rnd() < 0.25) continue; // weekends and some days off
    const count = rnd() < 0.7 ? 1 : 2;
    for (let n = 0; n < count; n++) {
      const win = rnd() < 0.55;
      const r = win ? Math.round((1 + rnd() * 2) * 10) / 10 : -1;
      const contracts = rnd() < 0.8 ? 4 : 2; // MNQ micros
      const riskPoints = 10 + Math.round(rnd() * 10);
      const points = Math.round(r * riskPoints * 4) / 4;
      const direction = rnd() < 0.5 ? "long" : "short";
      const entry = Math.round((21000 + rnd() * 800) * 4) / 4;
      const exit = direction === "long" ? entry + points : entry - points;
      const pnl = Math.round(points * 2 * contracts * 100) / 100; // MNQ = $2 per point
      const broke = !win && rnd() < 0.5;
      const trade = await db.trade.create({
        data: {
          day,
          time: n === 0 ? "15:4" + Math.floor(rnd() * 10) : "16:1" + Math.floor(rnd() * 10),
          accountId: account.id,
          instrument: "MNQ",
          direction,
          setupId: setups[Math.floor(rnd() * setups.length)].id,
          entry,
          exit,
          contracts,
          pnl,
          rMultiple: r,
          emotions: win ? (rnd() < 0.5 ? "Calm" : "Confident, Patient") : broke ? "FOMO" : "Calm",
          ruleBroken: broke,
          notes: win ? "Waited for displacement and entered on the FVG." : broke ? "Entered without confirmation." : "Valid setup, just didn't work.",
        },
      });
      if (broke) {
        const m = mistakes[Math.floor(rnd() * 4)]; // the first few mistakes keep coming back
        await db.tradeMistake.create({ data: { tradeId: trade.id, mistakeId: m.id } });
      }
      created++;
    }
  }
  console.log(`• Trading: added Lucid 25K Flex account, ${setups.length} setups, ${mistakes.length} mistakes and ${created} demo trades`);
}

async function seedBusiness() {
  if ((await db.contentItem.count()) + (await db.project.count()) + (await db.inboxItem.count()) > 0)
    return console.log("• Business: already have data, skipped");
  const today = todayKey();
  // No TikTok accounts yet: add yours on the Business page.
  const videos = [
    { title: "3 mistakes I made in my first prop firm challenge", stage: "script", plannedDay: addDays(today, 2), script: "Hook: I blew my first challenge in 4 days.\n1. No daily loss limit\n2. Trading the news\n3. Revenge trades\nCTA: follow for part 2" },
    { title: "Day in the life of a Dutch day trader", stage: "idea" },
    { title: "What is a Silver Bullet setup? (60 sec)", stage: "filmed", plannedDay: addDays(today, 1) },
    { title: "My morning routine before the NY open", stage: "posted", postedDay: addDays(today, -3) },
    { title: "Why I journal every trade", stage: "posted", postedDay: addDays(today, -10) },
    { title: "Funded payout reaction", stage: "idea" },
  ];
  for (const [i, v] of videos.entries()) await db.contentItem.create({ data: { ...v, sortOrder: i } });

  await db.project.createMany({
    data: [
      { name: "Webshop relaunch", status: "active", nextAction: "Pick a new Shopify theme", deadline: addDays(today, 12) },
      { name: "Trading course (mini)", status: "idea", nextAction: "Write the outline of 5 lessons" },
      { name: "Freelance client website", status: "active", nextAction: "Send the first design to the client", deadline: addDays(today, -1) },
    ],
  });
  await db.inboxItem.createMany({
    data: [{ text: "TikTok series: 30 days of funded trading" }, { text: "Ask accountant about BV vs eenmanszaak" }, { text: "Try a standing desk" }],
  });
  console.log("• Business: added 6 videos, 3 projects and 3 inbox ideas");
}

async function seedMoney() {
  if ((await db.budgetCategory.count()) > 0) return console.log("• Money: already have data, skipped");
  const today = todayKey();
  const rnd = random(99);
  const income = ["Salary / business income", "Trading payouts", "TikTok / side income", "Other income"];
  const expenses: [string, number | null][] = [
    ["Housing (rent / mortgage)", 1100],
    ["Energy & water", 180],
    ["Groceries", 400],
    ["Insurance", 160],
    ["Transport & fuel", 150],
    ["Phone & internet", 60],
    ["Subscriptions", 50],
    ["Eating out", 150],
    ["Sport & health", 60],
    ["Trading costs (evals, data)", 150],
    ["Business costs", 100],
    ["Clothing", 75],
    ["Other", 100],
  ];
  const inc = await Promise.all(income.map((name) => db.budgetCategory.create({ data: { name, kind: "income" } })));
  const exp = await Promise.all(expenses.map(([name, monthlyBudget]) => db.budgetCategory.create({ data: { name, kind: "expense", monthlyBudget } })));

  // 4 months of demo transactions
  const rows: { day: string; amount: number; categoryId: string; note: string | null }[] = [];
  for (let m = 3; m >= 0; m--) {
    const first = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - m, 1));
    const ym = first.toISOString().slice(0, 7);
    const d = (day: number) => `${ym}-${String(day).padStart(2, "0")}`;
    const ok = (day: string) => day <= today;
    const push = (day: string, amount: number, categoryId: string, note: string | null = null) => ok(day) && rows.push({ day, amount: Math.round(amount * 100) / 100, categoryId, note });
    push(d(1), 2600 + Math.round(rnd() * 600), inc[0].id, "Client invoices");
    if (rnd() < 0.6) push(d(15), 400 + Math.round(rnd() * 800), inc[1].id, "Lucid payout");
    if (rnd() < 0.5) push(d(20), 50 + Math.round(rnd() * 150), inc[2].id, "Creator rewards");
    push(d(1), 1100, exp[0].id, "Rent");
    push(d(2), 175, exp[1].id);
    push(d(3), 158, exp[3].id, "Zorg + inboedel");
    push(d(5), 55, exp[5].id);
    push(d(5), 38 + Math.round(rnd() * 15), exp[6].id, "Netflix, Spotify, TradingView");
    push(d(6), 59, exp[8].id, "Gym");
    for (const day of [4, 9, 13, 18, 23, 27]) push(d(day), 45 + rnd() * 50, exp[2].id, "Albert Heijn");
    for (const day of [8, 22]) push(d(day), 55 + rnd() * 30, exp[4].id, "Fuel");
    if (rnd() < 0.7) push(d(12), 25 + rnd() * 60, exp[7].id);
    if (rnd() < 0.5) push(d(10), 99, exp[9].id, "Evaluation account");
    if (rnd() < 0.4) push(d(17), 40 + rnd() * 100, exp[11].id);
  }
  await db.transaction.createMany({ data: rows });
  await db.savingsGoal.createMany({
    data: [
      { name: "Emergency fund (6 months)", target: 12000, saved: 7400 },
      { name: "New car", target: 8000, saved: 1900, deadline: `${Number(today.slice(0, 4)) + 1}-09-01` },
      { name: "Trading buffer", target: 3000, saved: 2250 },
    ],
  });
  console.log(`• Money: added ${income.length + expenses.length} categories, ${rows.length} transactions and 3 savings goals`);
}

async function seedGoals() {
  if ((await db.goal.count()) > 0) return console.log("• Goals: already have data, skipped");
  const today = todayKey();
  const year = Number(today.slice(0, 4));
  const quarter = Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1;
  const habit = (name: string) => db.habit.findFirst({ where: { name } });
  const project = (name: string) => db.project.findFirst({ where: { name } });

  const g1 = await db.goal.create({ data: { year, title: "Become a consistently profitable funded trader" } });
  const o1 = await db.objective.create({ data: { goalId: g1.id, quarter, title: "Trade the Lucid account with discipline" } });
  const kr1 = await db.keyResult.create({ data: { objectiveId: o1.id, title: "Trading days without breaking a rule", startValue: 0, target: 20, current: 11, unit: "days" } });
  await db.keyResult.create({ data: { objectiveId: o1.id, title: "Profit on the 25K Flex", startValue: 0, target: 1250, current: 820, unit: "$" } });
  for (const name of ["Pre-market prep before 15:30", "Trading journal after the session"]) {
    const h = await habit(name);
    if (h) await db.habit.update({ where: { id: h.id }, data: { keyResultId: kr1.id } });
  }
  await db.task.updateMany({ where: { title: "Pre-market prep: mark NQ levels and daily bias" }, data: { keyResultId: kr1.id } });

  const g2 = await db.goal.create({ data: { year, title: "Grow TikTok into a real side income" } });
  const o2 = await db.objective.create({ data: { goalId: g2.id, quarter, title: "Post consistently" } });
  const kr2 = await db.keyResult.create({ data: { objectiveId: o2.id, title: "Videos posted", startValue: 0, target: 24, current: 2, unit: "videos" } });
  await db.keyResult.create({ data: { objectiveId: o2.id, title: "Followers", startValue: 1200, target: 3000, current: 1650 } });
  await db.task.updateMany({ where: { title: "Film 2 TikToks for this week" }, data: { keyResultId: kr2.id } });

  const g3 = await db.goal.create({ data: { year, title: "Build a solid financial base" } });
  const o3 = await db.objective.create({ data: { goalId: g3.id, quarter, title: "Grow savings and side income" } });
  const kr3 = await db.keyResult.create({ data: { objectiveId: o3.id, title: "Emergency fund", startValue: 5000, target: 12000, current: 7400, unit: "€" } });
  await db.keyResult.create({ data: { objectiveId: o3.id, title: "Webshop relaunched", startValue: 0, target: 1, current: 0 } });
  const p = await project("Webshop relaunch");
  if (p) await db.project.update({ where: { id: p.id }, data: { keyResultId: kr3.id } });
  console.log("• Goals: added 3 yearly goals with objectives and key results for this quarter");
}

async function main() {
  // After "Remove demo data" in the app, never add demo data again.
  if (await db.setting.findUnique({ where: { key: "demoRemoved" } })) {
    console.log("• Demo data was removed in the app, so no demo data is added.");
    return;
  }
  await seedToday();
  await seedHabits();
  await seedHealth();
  await seedTrading();
  await seedBusiness();
  await seedMoney();
  await seedGoals();
}

main()
  .then(() => console.log("Seed finished."))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
