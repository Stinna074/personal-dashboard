import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { addDays, todayKey } from "@/lib/dates";
import { readBusiness, readCalendar, readGoals, readHabits, readHealth, readMoney, readTasks, readTrading } from "@/lib/ai/data";
import { readLife } from "@/lib/ai/life-data";
import type { Proposal } from "@/lib/ai/proposals";
import { userProfile } from "@/lib/ai/profile";
import { TIME_ZONE } from "@/lib/dates";

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const Range = z.object({ from: Day.describe("First day, YYYY-MM-DD"), to: Day.describe("Last day, YYYY-MM-DD (inclusive)") });

type ToolDef = {
  description: string;
  schema: z.ZodObject;
  label: string; // shown to the user while the tool runs
  run: (input: never) => Promise<unknown>;
};

function clampRange({ from, to }: { from: string; to: string }) {
  if (from > to) [from, to] = [to, from];
  const min = addDays(to, -366);
  return { from: from < min ? min : from, to };
}

const READ_TOOLS: Record<string, ToolDef> = {
  get_tasks: {
    description: "Tasks planned between two days (inclusive): title, done, top-3 priority, times carried over, linked key result.",
    schema: Range,
    label: "Reading your tasks",
    run: async (i: z.infer<typeof Range>) => {
      const r = clampRange(i);
      return readTasks(r.from, r.to);
    },
  },
  get_calendar: {
    description: "Apple Calendar events from a day for a number of days (max 14). Times are Amsterdam time.",
    schema: z.object({ from: Day, days: z.number().int().min(1).max(14) }),
    label: "Checking your calendar",
    run: async (i: { from: string; days: number }) => readCalendar(i.from, i.days),
  },
  get_habits: {
    description: "All active habits with today's status, this week's count, current streak and the last 7 days.",
    schema: z.object({}),
    label: "Looking at your habits",
    run: async () => readHabits(),
  },
  get_health_and_journal: {
    description: "Sleep hours, sleep quality (1-5), daily focus and journal entries, plus workouts, between two days.",
    schema: Range,
    label: "Reading your sleep and journal",
    run: async (i: z.infer<typeof Range>) => {
      const r = clampRange(i);
      return readHealth(r.from, r.to);
    },
  },
  get_trades: {
    description:
      "Trading journal between two days: every trade (NQ/MNQ, setup, P&L in USD, R, emotions, rules broken, mistakes), a summary, and each prop account's balance and distance to its max loss limit.",
    schema: Range,
    label: "Reading your trading journal",
    run: async (i: z.infer<typeof Range>) => {
      const r = clampRange(i);
      return readTrading(r.from, r.to);
    },
  },
  get_goals: {
    description: "Yearly goals with quarterly objectives and key results (current, target, progress %).",
    schema: z.object({ year: z.number().int().min(2000).max(2100).optional() }),
    label: "Checking your goals",
    run: async (i: { year?: number }) => readGoals(i.year),
  },
  get_money: {
    description: "Budget for a month (YYYY-MM): income, expenses, budget vs actual per category (EUR), and savings goals.",
    schema: z.object({ month: z.string().regex(/^\d{4}-\d{2}$/).optional() }),
    label: "Looking at your budget",
    run: async (i: { month?: string }) => readMoney(i.month),
  },
  get_life: {
    description:
      "People (birthdays, keep-in-touch, last contact), life admin dates (passport, insurance, car inspection, contracts) with days until due, notes and shopping or packing lists with open items, reading and learning list, focus minutes and mood/energy check-ins of the last 14 days, and net worth.",
    schema: z.object({}),
    label: "Looking at people, dates, notes and reading",
    run: async () => readLife(),
  },
  get_business: {
    description: "TikTok content board (idea, script, filmed, posted), side-hustle projects with next actions, and the open ideas inbox.",
    schema: z.object({}),
    label: "Looking at your business board",
    run: async () => readBusiness(),
  },
};

const ProposeTask = z.object({
  title: z.string().min(1).max(300).describe("Short task title, written like a to-do"),
  day: Day.describe("Day to plan the task on, YYYY-MM-DD"),
  top3: z.boolean().optional().describe("true to make it one of that day's top 3 priorities"),
});
const ProposeJournal = z.object({
  day: Day.describe("Journal day, YYYY-MM-DD"),
  text: z.string().min(1).max(4000).describe("The journal text, in the user's own voice"),
});

const PROPOSE_TOOLS = {
  propose_task: {
    description:
      "Suggest a new task. It is shown to the user as a card with a Confirm button and is NOT saved until they press it. Call once per task.",
    schema: ProposeTask,
  },
  propose_journal_entry: {
    description:
      "Suggest a journal entry for a day. It is shown as a card with a Confirm button and is NOT saved until the user presses it. On confirm it is added below any existing entry for that day.",
    schema: ProposeJournal,
  },
};

function toolParam(name: string, description: string, schema: z.ZodObject): Anthropic.Beta.BetaTool {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return {
    name,
    description,
    eager_input_streaming: true,
    input_schema: { ...json, type: "object" } as Anthropic.Beta.BetaTool.InputSchema,
  };
}

export const TOOLS: Anthropic.Beta.BetaTool[] = [
  ...Object.entries(READ_TOOLS).map(([name, t]) => toolParam(name, t.description, t.schema)),
  ...Object.entries(PROPOSE_TOOLS).map(([name, t]) => toolParam(name, t.description, t.schema)),
];

export function toolLabel(name: string): string {
  if (name in READ_TOOLS) return READ_TOOLS[name].label;
  if (name === "propose_task") return "Preparing a task";
  if (name === "propose_journal_entry") return "Preparing a journal entry";
  return "Working";
}

export type ToolOutcome = { content: string; isError?: boolean; proposal?: Proposal };

/** Runs one tool call. Input comes from the model, so it is validated first. */
export async function runTool(name: string, input: unknown): Promise<ToolOutcome> {
  try {
    if (name in READ_TOOLS) {
      const tool = READ_TOOLS[name];
      const parsed = tool.schema.safeParse(input ?? {});
      if (!parsed.success) return { content: `Invalid input: ${parsed.error.message}`, isError: true };
      const result = await tool.run(parsed.data as never);
      return { content: JSON.stringify(result) };
    }
    if (name === "propose_task") {
      const parsed = ProposeTask.safeParse(input);
      if (!parsed.success) return { content: `Invalid input: ${parsed.error.message}`, isError: true };
      const proposal: Proposal = {
        id: randomUUID(),
        kind: "task",
        title: parsed.data.title.trim(),
        day: parsed.data.day,
        top3: Boolean(parsed.data.top3),
        status: "pending",
      };
      return { content: "Shown to the user as a card. Not saved until they press Confirm.", proposal };
    }
    if (name === "propose_journal_entry") {
      const parsed = ProposeJournal.safeParse(input);
      if (!parsed.success) return { content: `Invalid input: ${parsed.error.message}`, isError: true };
      const proposal: Proposal = { id: randomUUID(), kind: "journal", day: parsed.data.day, text: parsed.data.text.trim(), status: "pending" };
      return { content: "Shown to the user as a card. Not saved until they press Confirm.", proposal };
    }
    return { content: `Unknown tool ${name}`, isError: true };
  } catch (err) {
    return { content: `Tool failed: ${err instanceof Error ? err.message : String(err)}`, isError: true };
  }
}

export function systemPrompt(): string {
  const now = new Date();
  const today = todayKey();
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: TIME_ZONE }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TIME_ZONE }).format(now);
  const { name, context } = userProfile();
  return `You are the personal assistant inside ${name}'s private dashboard. The dashboard holds tasks, habits, sleep and health, a journal, people and birthdays, notes and lists, life admin dates, reading, a budget in euros, net worth, yearly goals with OKRs, and (if used) trading, social media and business projects.
${context ? `\n${context}\n` : ""}
Now: ${weekday} ${today} (YYYY-MM-DD), ${time} local time.

How to work:
- Answer questions about ${name}'s life from the dashboard data. Read it with the get_* tools before you answer; never guess or invent numbers, trades, events or entries. If the data is empty or missing, say so.
- Call several read tools at once when a question needs more than one.
- To add a task or a journal entry, use propose_task or propose_journal_entry. They only show a card; ${name} must press Confirm to save it. Never say something is saved. Say it is ready to confirm. Only propose what ${name} asked for or clearly agreed to.
- Write short, warm, plain English for a beginner. Use **bold** and short bullet lists where they help. No tables, no headings.
- Show dates as dd-mm-yyyy and times on a 24-hour clock. The budget is in euros; trading P&L, if there is any, is in US dollars.
- For trading, coach on process and rules (risk, the max loss limit, recurring mistakes, emotions), based on the journal. Do not predict prices or give buy or sell calls, and never give financial, medical or legal advice: suggest a professional when it matters.`;
}
