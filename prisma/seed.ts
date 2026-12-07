// Demo data so you can try the dashboard right away.
// Run with: npm run db:seed
// Each section only adds data when that part of the database is still empty,
// so running it again never overwrites what you entered yourself.
import { config } from "dotenv";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../lib/generated/prisma/client";
import { addDays, todayKey } from "../lib/dates";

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

async function main() {
  await seedToday();
  // Later build phases add their demo data here (habits, trading, content, money, goals).
}

main()
  .then(() => console.log("Seed finished."))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
