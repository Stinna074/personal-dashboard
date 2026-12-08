import "server-only";
import { db } from "@/lib/db";
import { addDays } from "@/lib/dates";

// Repeating tasks. A rule is one of:
//   daily              every day
//   weekdays           Monday to Friday
//   weekly:1,3,5       on these weekdays (0 = Sunday, 1 = Monday ... 6 = Saturday)
//   monthly:15         on this day of the month (31 = the last day of every month)

export const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function validRule(rule: string): boolean {
  if (rule === "daily" || rule === "weekdays") return true;
  if (/^weekly:[0-6](,[0-6])*$/.test(rule)) return true;
  const m = /^monthly:(\d{1,2})$/.exec(rule);
  return !!m && Number(m[1]) >= 1 && Number(m[1]) <= 31;
}

export function ruleLabel(rule: string): string {
  if (rule === "daily") return "Every day";
  if (rule === "weekdays") return "Every weekday";
  if (rule.startsWith("weekly:")) {
    const days = rule.slice(7).split(",").map(Number).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    return `Every ${days.map((d) => WEEKDAY_NAMES[d]).join(", ")}`;
  }
  if (rule.startsWith("monthly:")) {
    const n = Number(rule.slice(8));
    return n === 31 ? "Last day of every month" : `Every month on the ${n}${n === 1 || n === 21 ? "st" : n === 2 || n === 22 ? "nd" : n === 3 || n === 23 ? "rd" : "th"}`;
  }
  return rule;
}

/** Does the rule fall on this day (YYYY-MM-DD)? */
export function occursOn(rule: string, day: string): boolean {
  const date = new Date(`${day}T12:00:00Z`);
  const wd = date.getUTCDay();
  if (rule === "daily") return true;
  if (rule === "weekdays") return wd >= 1 && wd <= 5;
  if (rule.startsWith("weekly:")) return rule.slice(7).split(",").map(Number).includes(wd);
  if (rule.startsWith("monthly:")) {
    const n = Number(rule.slice(8));
    const lastOfMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    return date.getUTCDate() === Math.min(n, lastOfMonth);
  }
  return false;
}

/**
 * Makes today's task for every repeating task that falls on today, once.
 * Missed days are not filled in afterwards, so nothing piles up while the PC was off.
 */
export async function ensureRecurringTasks(today: string): Promise<void> {
  const list = await db.recurringTask.findMany({ where: { active: true, startDay: { lte: today } } });
  for (const r of list) {
    if (r.lastDay && r.lastDay >= today) continue;
    if (occursOn(r.rule, today)) {
      const exists = await db.task.findFirst({ where: { recurringId: r.id, day: today }, select: { id: true } });
      if (!exists) {
        const last = await db.task.findFirst({ where: { day: today }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
        await db.task.create({ data: { title: r.title, day: today, recurringId: r.id, sortOrder: (last?.sortOrder ?? -1) + 1 } });
      }
    }
    await db.recurringTask.update({ where: { id: r.id }, data: { lastDay: today } });
  }
}

/** Planned (not yet made) repeats for future days, for the week view. */
export async function plannedRepeats(from: string, days: number, today: string): Promise<{ day: string; id: string; title: string }[]> {
  const list = await db.recurringTask.findMany({ where: { active: true } });
  const out: { day: string; id: string; title: string }[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i);
    if (day <= today) continue; // today's and earlier are real tasks already
    for (const r of list) if (r.startDay <= day && occursOn(r.rule, day)) out.push({ day, id: r.id, title: r.title });
  }
  return out;
}
