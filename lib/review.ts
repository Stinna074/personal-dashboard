import "server-only";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { db } from "@/lib/db";
import { addDays, todayKey, weekStart } from "@/lib/dates";
import { getHabits } from "@/lib/stats/habits";
import { sleepByDay } from "@/lib/health/stats";
import { syncKeyResults } from "@/lib/goals/sources";
import { krProgress, readTrading } from "@/lib/ai/data";
import { aiModel, ai, aiConfigured, aiErrorMessage, fallbackParams } from "@/lib/ai/client";

export const DEFAULT_QUESTIONS = [
  "What went well this week, and why?",
  "What didn't go to plan, and what did you learn from it?",
  "What is the one thing you will do differently next week?",
];

import type { ReviewAnswer } from "@/lib/review-types";
import { userProfile } from "@/lib/ai/profile";
export type { ReviewAnswer };

/** On Sunday you review the current week; on other days the week that just ended. */
export function defaultReviewWeek(today = todayKey()): string {
  const [y, m, d] = today.split("-").map(Number);
  const isSunday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
  return isSunday ? weekStart(today) : addDays(weekStart(today), -7);
}

export function isoWeekNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((date.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

export type WeekStats = Awaited<ReturnType<typeof computeWeekStats>>;

export async function computeWeekStats(start: string) {
  const end = addDays(start, 6);
  const today = todayKey();
  const lastDay = end < today ? end : today; // for a running week, count up to today
  const daysCounted = Math.max(1, Math.round((Date.parse(lastDay) - Date.parse(start)) / 86400000) + 1);
  const month = end.slice(0, 7);
  const quarter = Math.floor((Number(end.slice(5, 7)) - 1) / 3) + 1;
  const year = Number(end.slice(0, 4));

  await syncKeyResults();
  const [tasks, habits, trading, posted, planned, notes, workouts, categories, monthTx, krs, focus] = await Promise.all([
    db.task.findMany({ where: { day: { gte: start, lte: end } } }),
    getHabits(end < today ? end : today),
    readTrading(start, end, lastDay),
    db.contentItem.findMany({ where: { postedDay: { gte: start, lte: end } } }),
    db.contentItem.count({ where: { plannedDay: { gte: start, lte: end } } }),
    db.dailyNote.findMany({ where: { day: { gte: start, lte: end } } }),
    db.workout.findMany({ where: { day: { gte: start, lte: end } } }),
    db.budgetCategory.findMany(),
    db.transaction.findMany({ where: { day: { startsWith: month } }, include: { category: true } }),
    db.keyResult.findMany({ where: { objective: { quarter, goal: { year } } }, include: { objective: true } }),
    db.focusSession.aggregate({ where: { day: { gte: start, lte: end } }, _sum: { minutes: true }, _count: true }),
  ]);
  const moods = notes.filter((n) => n.mood != null).map((n) => n.mood!);
  const energies = notes.filter((n) => n.energy != null).map((n) => n.energy!);
  const avg1 = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : null);

  // Tasks
  const done = tasks.filter((t) => t.done);
  const slipped = tasks.filter((t) => !t.done);
  const priorities = tasks.filter((t) => t.isPriority);

  // Habits: done days (daily) or count vs target (weekly), within the week.
  const habitRows = habits
    .filter((h) => h.active)
    .map((h) => {
      const inWeek = h.days.filter((d) => d >= start && d <= end).length;
      const target = h.frequency === "daily" ? daysCounted : h.targetPerWeek;
      return { name: h.name, frequency: h.frequency, done: inWeek, target, pct: target ? Math.min(100, Math.round((inWeek / target) * 100)) : 0 };
    });
  const habitPct = habitRows.length ? Math.round(habitRows.reduce((s, h) => s + h.pct, 0) / habitRows.length) : 0;

  // Money (month of the week's end)
  const spentBy = new Map<string, number>();
  for (const t of monthTx) spentBy.set(t.categoryId, (spentBy.get(t.categoryId) ?? 0) + t.amount);
  const weekExpenses = monthTx
    .filter((t) => t.category.kind === "expense" && t.day >= start && t.day <= end)
    .reduce((s, t) => s + t.amount, 0);
  const overBudget = categories
    .filter((c) => c.kind === "expense" && c.monthlyBudget && (spentBy.get(c.id) ?? 0) > c.monthlyBudget)
    .map((c) => ({ name: c.name, spent: Math.round(spentBy.get(c.id) ?? 0), budget: c.monthlyBudget! }));
  const monthBudget = categories.filter((c) => c.kind === "expense").reduce((s, c) => s + (c.monthlyBudget ?? 0), 0);
  const monthSpent = monthTx.filter((t) => t.category.kind === "expense").reduce((s, t) => s + t.amount, 0);

  // Sleep
  const sleep = [...(await sleepByDay(start, lastDay)).values()].map((v) => v.hours);
  const quality = notes.filter((n) => n.sleepQuality != null);

  const keyResults = krs.map((k) => ({ title: k.title, objective: k.objective.title, progress: krProgress(k), current: k.current, target: k.target, unit: k.unit }));

  return {
    week: { start, end, number: isoWeekNumber(start), complete: end < today, daysCounted },
    tasks: {
      planned: tasks.length,
      done: done.length,
      slipped: slipped.length,
      completionPct: tasks.length ? Math.round((done.length / tasks.length) * 100) : 0,
      top3Done: priorities.filter((t) => t.done).length,
      top3Planned: priorities.length,
      slippedTitles: slipped.slice(0, 12).map((t) => t.title),
      focusMinutes: focus._sum.minutes ?? 0,
      focusBlocks: focus._count,
    },
    habits: { consistencyPct: habitPct, rows: habitRows },
    trading: { ...trading.summary, accounts: trading.accounts },
    content: { posted: posted.length, postedTitles: posted.map((p) => p.title), planned },
    money: {
      month,
      weekExpenses: Math.round(weekExpenses * 100) / 100,
      monthSpent: Math.round(monthSpent),
      monthBudget: Math.round(monthBudget),
      overBudget,
    },
    health: {
      avgSleep: sleep.length ? Math.round((sleep.reduce((s, h) => s + h, 0) / sleep.length) * 10) / 10 : null,
      avgQuality: quality.length ? Math.round((quality.reduce((s, n) => s + (n.sleepQuality ?? 0), 0) / quality.length) * 10) / 10 : null,
      workouts: workouts.length,
      journalDays: notes.filter((n) => n.journal?.trim()).length,
      avgMood: avg1(moods),
      avgEnergy: avg1(energies),
    },
    okrs: {
      quarter: `Q${quarter} ${year}`,
      avgProgress: keyResults.length ? Math.round(keyResults.reduce((s, k) => s + k.progress, 0) / keyResults.length) : 0,
      keyResults,
    },
  };
}

const ReviewOutput = z.object({
  summary: z.string().describe("The weekly review text"),
  questions: z.array(z.string()).describe("Exactly three reflection questions"),
});

async function writeSummary(stats: WeekStats): Promise<{ summary: string | null; questions: string[]; error?: string }> {
  if (!aiConfigured()) return { summary: null, questions: DEFAULT_QUESTIONS };
  try {
    const { name, context } = userProfile();
    const reply = await ai().beta.messages.parse({
      model: aiModel(),
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium", format: betaZodOutputFormat(ReviewOutput) },
      ...fallbackParams(),
      system: `You write ${name}'s weekly review in their personal dashboard, where they track tasks, habits, sleep, focus time, a budget in euros, quarterly OKRs and (if used) trading and content.${context ? `\n${context}` : ""}

summary: 120 to 180 words of plain, honest, encouraging English. Start with one sentence on how the week went overall. Then 4 to 6 bullets ("- ") covering the areas that have data this week: tasks and focus time, habits, mood, trading (P&L in US dollars, win rate, recurring mistakes and rules broken, risk room to the max loss limit), content, money and OKRs, each with the key number. Skip areas without data. End with one line starting "**Next week:**" naming the single most useful change. Use **bold** sparingly. Only use the numbers in the data.

questions: exactly 3 short reflection questions tailored to this week's data, for ${name} to answer.`,
      messages: [{ role: "user", content: `This week's numbers (JSON):\n${JSON.stringify(stats)}` }],
    });
    const out = reply.parsed_output;
    if (reply.stop_reason === "refusal" || !out) return { summary: null, questions: DEFAULT_QUESTIONS, error: "Claude could not write the summary." };
    const questions = out.questions.map((q) => q.trim()).filter(Boolean).slice(0, 3);
    return { summary: out.summary.trim(), questions: questions.length === 3 ? questions : DEFAULT_QUESTIONS };
  } catch (err) {
    return { summary: null, questions: DEFAULT_QUESTIONS, error: aiErrorMessage(err) };
  }
}

const running = new Map<string, Promise<{ error?: string }>>();

/**
 * Creates the review for a week, or refreshes its numbers and summary.
 * Your answers are kept when you refresh.
 */
export function generateReview(start: string): Promise<{ error?: string }> {
  const existing = running.get(start);
  if (existing) return existing;
  const job = (async () => {
    const stats = await computeWeekStats(start);
    const current = await db.weeklyReview.findUnique({ where: { weekStart: start } });
    const ai = await writeSummary(stats);
    const keepAnswers = current?.answers ? (JSON.parse(current.answers) as ReviewAnswer[]) : null;
    const answers: ReviewAnswer[] = keepAnswers ?? ai.questions.map((question) => ({ question, answer: "" }));
    const data = {
      stats: JSON.stringify(stats),
      summary: ai.summary ?? current?.summary ?? null,
      answers: JSON.stringify(answers),
    };
    await db.weeklyReview.upsert({ where: { weekStart: start }, create: { weekStart: start, ...data }, update: data });
    return { error: ai.error };
  })().finally(() => running.delete(start));
  running.set(start, job);
  return job;
}
