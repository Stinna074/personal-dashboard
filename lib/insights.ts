import "server-only";
import { db } from "@/lib/db";
import { addDays } from "@/lib/dates";
import { sleepByDay } from "@/lib/health/stats";
import { money } from "@/lib/stats/trading";

// Links between areas, over the last 90 days. An insight only shows when both sides
// have at least MIN_DAYS days, so a handful of days can't tell a misleading story.
const MIN_DAYS = 5;
const WINDOW = 90;

export type Insight = { id: string; area: "sleep" | "habits" | "workout" | "mood"; title: string; text: string; detail: string };

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const pct = (n: number) => `${Math.round(n)}%`;

export async function getInsights(today: string): Promise<{ insights: Insight[]; window: number; minDays: number }> {
  const from = addDays(today, -WINDOW + 1);
  const yesterday = addDays(today, -1); // today isn't finished yet
  const [trades, sleep, habits, logs, workouts, checkIns] = await Promise.all([
    db.trade.findMany({ where: { day: { gte: from, lte: yesterday } }, select: { day: true, pnl: true } }),
    sleepByDay(from, yesterday),
    db.habit.findMany({ where: { active: true, frequency: "daily" }, select: { id: true, name: true, createdAt: true } }),
    db.habitLog.findMany({ where: { day: { gte: from, lte: yesterday } }, select: { habitId: true, day: true } }),
    db.workout.findMany({ where: { day: { gte: from, lte: yesterday } }, select: { day: true } }),
    db.dailyNote.findMany({ where: { day: { gte: from, lte: today }, OR: [{ mood: { not: null } }, { energy: { not: null } }] }, select: { day: true, mood: true, energy: true } }),
  ]);
  const insights: Insight[] = [];

  // Per trading day: P&L, wins and trades.
  const tradeDays = new Map<string, { pnl: number; wins: number; count: number }>();
  for (const t of trades) {
    const d = tradeDays.get(t.day) ?? { pnl: 0, wins: 0, count: 0 };
    d.pnl += t.pnl;
    d.count += 1;
    if (t.pnl > 0) d.wins += 1;
    tradeDays.set(t.day, d);
  }

  // 1. Sleep and trading.
  const rested: string[] = [];
  const short: string[] = [];
  for (const day of tradeDays.keys()) {
    const s = sleep.get(day);
    if (!s) continue;
    (s.hours >= 7 ? rested : short).push(day);
  }
  if (rested.length >= MIN_DAYS && short.length >= MIN_DAYS) {
    const winRate = (days: string[]) => {
      const w = days.reduce((s, d) => s + tradeDays.get(d)!.wins, 0);
      const c = days.reduce((s, d) => s + tradeDays.get(d)!.count, 0);
      return (w / c) * 100;
    };
    const a = winRate(rested);
    const b = winRate(short);
    const pa = avg(rested.map((d) => tradeDays.get(d)!.pnl));
    const pb = avg(short.map((d) => tradeDays.get(d)!.pnl));
    insights.push({
      id: "sleep-trading",
      area: "sleep",
      title: "Sleep and trading",
      text:
        Math.abs(a - b) < 5
          ? `Your win rate is about the same after a short night (${pct(b)}) as after 7+ hours (${pct(a)}).`
          : `Win rate ${pct(a)} after 7+ hours of sleep, ${pct(b)} after less.`,
      detail: `Average day ${money(Math.round(pa), { sign: true })} vs ${money(Math.round(pb), { sign: true })}, over ${rested.length} rested and ${short.length} short-night trading days`,
    });
  }

  // 2. Trading P&L with and without each daily habit. Shows the habit with the biggest gap.
  const doneOn = new Map<string, Set<string>>();
  for (const l of logs) {
    if (!doneOn.has(l.habitId)) doneOn.set(l.habitId, new Set());
    doneOn.get(l.habitId)!.add(l.day);
  }
  let best: { name: string; withAvg: number; withoutAvg: number; w: number; wo: number } | null = null;
  for (const h of habits) {
    const created = h.createdAt.toISOString().slice(0, 10);
    const days = [...tradeDays.keys()].filter((d) => d >= created);
    const withDays = days.filter((d) => doneOn.get(h.id)?.has(d));
    const withoutDays = days.filter((d) => !doneOn.get(h.id)?.has(d));
    if (withDays.length < MIN_DAYS || withoutDays.length < MIN_DAYS) continue;
    const withAvg = avg(withDays.map((d) => tradeDays.get(d)!.pnl));
    const withoutAvg = avg(withoutDays.map((d) => tradeDays.get(d)!.pnl));
    if (!best || Math.abs(withAvg - withoutAvg) > Math.abs(best.withAvg - best.withoutAvg)) {
      best = { name: h.name, withAvg, withoutAvg, w: withDays.length, wo: withoutDays.length };
    }
  }
  if (best) {
    insights.push({
      id: "habit-pnl",
      area: "habits",
      title: `Trading on "${best.name}" days`,
      text: `Average trading day ${money(Math.round(best.withAvg), { sign: true })} when you did "${best.name}", ${money(Math.round(best.withoutAvg), { sign: true })} when you didn't.`,
      detail: `${best.w} days with, ${best.wo} days without. The habit with the biggest gap is shown.`,
    });
  }

  // 3. Habits on workout days.
  if (habits.length) {
    const workoutDays = new Set(workouts.map((w) => w.day));
    const habitDays = new Set(logs.map((l) => l.day));
    const firstDay = [...habitDays].sort()[0];
    if (firstDay) {
      const all = Array.from({ length: WINDOW - 1 }, (_, i) => addDays(from, i)).filter((d) => d >= firstDay && d <= yesterday);
      const withW = all.filter((d) => workoutDays.has(d));
      const withoutW = all.filter((d) => !workoutDays.has(d));
      if (withW.length >= MIN_DAYS && withoutW.length >= MIN_DAYS) {
        const ids = new Set(habits.map((h) => h.id));
        const rate = (days: string[]) =>
          avg(days.map((d) => (logs.filter((l) => l.day === d && ids.has(l.habitId)).length / habits.length) * 100));
        const a = rate(withW);
        const b = rate(withoutW);
        insights.push({
          id: "workout-habits",
          area: "workout",
          title: "Workouts and habits",
          text:
            Math.abs(a - b) < 5
              ? `You tick off about as many habits on workout days (${pct(a)}) as on other days (${pct(b)}).`
              : `On workout days you tick off ${pct(a)} of your daily habits, on other days ${pct(b)}.`,
          detail: `${withW.length} workout days, ${withoutW.length} other days`,
        });
      }
    }
  }

  // 4. Sleep and mood: the check-in of a day against the night before it.
  const one = (n: number) => n.toFixed(1).replace(".", ",");
  const moodDays = checkIns.filter((c) => c.mood);
  const moodRested = moodDays.filter((c) => (sleep.get(c.day)?.hours ?? 0) >= 7);
  const moodShort = moodDays.filter((c) => sleep.has(c.day) && sleep.get(c.day)!.hours < 7);
  if (moodRested.length >= MIN_DAYS && moodShort.length >= MIN_DAYS) {
    const a = avg(moodRested.map((c) => c.mood!));
    const b = avg(moodShort.map((c) => c.mood!));
    insights.push({
      id: "sleep-mood",
      area: "mood",
      title: "Sleep and mood",
      text: Math.abs(a - b) < 0.3 ? `Your mood is about the same after a short night (${one(b)}) as after 7+ hours (${one(a)}).` : `Your mood averages ${one(a)} of 5 after 7+ hours of sleep, and ${one(b)} after a shorter night.`,
      detail: `${moodRested.length} rested and ${moodShort.length} short-night days with a check-in`,
    });
  }

  // 5. Workouts and energy.
  const energyDays = checkIns.filter((c) => c.energy && c.day <= yesterday);
  const workoutSet = new Set(workouts.map((w) => w.day));
  const eW = energyDays.filter((c) => workoutSet.has(c.day));
  const eWo = energyDays.filter((c) => !workoutSet.has(c.day));
  if (eW.length >= MIN_DAYS && eWo.length >= MIN_DAYS) {
    const a = avg(eW.map((c) => c.energy!));
    const b = avg(eWo.map((c) => c.energy!));
    insights.push({
      id: "workout-energy",
      area: "mood",
      title: "Workouts and energy",
      text: Math.abs(a - b) < 0.3 ? `Your energy is about the same on workout days (${one(a)}) as on other days (${one(b)}).` : `Your energy averages ${one(a)} of 5 on workout days, and ${one(b)} on other days.`,
      detail: `${eW.length} workout days and ${eWo.length} other days with a check-in`,
    });
  }

  return { insights, window: WINDOW, minDays: MIN_DAYS };
}
