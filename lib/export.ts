import "server-only";
import { db } from "@/lib/db";

// Everything you entered, as plain data. Secrets (API keys, passwords, tokens) and
// internal bookkeeping are left out on purpose.

const SKIP_SETTING = /^(config:(?!USER_NAME$|USER_ABOUT$|WEATHER_)|reminderSent:|reminderDismissed:|session)/;

export const EXPORT_TABLES = {
  tasks: () => db.task.findMany({ orderBy: [{ day: "asc" }, { sortOrder: "asc" }] }),
  recurringTasks: () => db.recurringTask.findMany(),
  dailyNotes: () => db.dailyNote.findMany({ orderBy: { day: "asc" } }),
  focusSessions: () => db.focusSession.findMany({ orderBy: { createdAt: "asc" } }),
  habits: () => db.habit.findMany(),
  habitLogs: () => db.habitLog.findMany({ orderBy: { day: "asc" } }),
  workouts: () => db.workout.findMany({ orderBy: { day: "asc" } }),
  healthMetrics: () => db.healthMetric.findMany({ orderBy: [{ metric: "asc" }, { day: "asc" }] }),
  notes: () => db.note.findMany(),
  noteItems: () => db.noteItem.findMany(),
  people: () => db.person.findMany(),
  lifeAdmin: () => db.adminItem.findMany(),
  reading: () => db.readingItem.findMany(),
  goals: () => db.goal.findMany(),
  objectives: () => db.objective.findMany(),
  keyResults: () => db.keyResult.findMany(),
  weeklyReviews: () => db.weeklyReview.findMany(),
  budgetCategories: () => db.budgetCategory.findMany(),
  transactions: () => db.transaction.findMany({ orderBy: { day: "asc" } }),
  categoryRules: () => db.categoryRule.findMany(),
  fixedCosts: () => db.fixedCost.findMany(),
  savingsGoals: () => db.savingsGoal.findMany(),
  netWorthItems: () => db.netWorthItem.findMany(),
  netWorthHistory: () => db.netWorthSnapshot.findMany(),
  holdings: () => db.holding.findMany(),
  portfolioSnapshots: () => db.portfolioSnapshot.findMany(),
  tradingAccounts: () => db.tradingAccount.findMany(),
  trades: () => db.trade.findMany({ orderBy: { day: "asc" } }),
  setups: () => db.setup.findMany(),
  mistakes: () => db.mistake.findMany(),
  tradeMistakes: () => db.tradeMistake.findMany(),
  contentAccounts: () => db.contentAccount.findMany(),
  contentItems: () => db.contentItem.findMany(),
  socialDaily: () => db.socialDaily.findMany(),
  socialPosts: () => db.socialPost.findMany(),
  projects: () => db.project.findMany(),
  ideas: () => db.inboxItem.findMany(),
  chatMessages: () => db.chatMessage.findMany({ orderBy: { createdAt: "asc" } }),
  settings: async () => (await db.setting.findMany()).filter((s) => !SKIP_SETTING.test(s.key)),
} as const;

export type ExportTable = keyof typeof EXPORT_TABLES;
export const EXPORT_NAMES = Object.keys(EXPORT_TABLES) as ExportTable[];

export async function exportAll() {
  const out: Record<string, unknown[]> = {};
  for (const name of EXPORT_NAMES) out[name] = await EXPORT_TABLES[name]();
  return {
    exportedAt: new Date().toISOString(),
    app: "personal-dashboard",
    aiGenerated: "Written by AI (Claude): dailyNotes[].morningBrief, weeklyReviews[].summary, and chatMessages[] with role \"assistant\".",
    data: out,
  };
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportCsv(name: ExportTable): Promise<string> {
  const rows = (await EXPORT_TABLES[name]()) as Record<string, unknown>[];
  if (rows.length === 0) return "";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
}
