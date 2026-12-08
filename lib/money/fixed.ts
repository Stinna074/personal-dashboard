import "server-only";
import { db } from "@/lib/db";
import { addDays } from "@/lib/dates";

/** The date `months` months after `day`, on the anchor day (31 = last day of that month). */
export function nextOccurrence(day: string, interval: string, anchorDay: number): string {
  const [y, m] = day.split("-").map(Number);
  const months = interval === "yearly" ? 12 : 1;
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(anchorDay, last));
  return first.toISOString().slice(0, 10);
}

/** What a fixed cost costs per month (a yearly one counts for 1/12). */
export const perMonth = (c: { amount: number; interval: string }) => (c.interval === "yearly" ? c.amount / 12 : c.amount);

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.5, b * 0.02);

/**
 * Books every fixed cost whose day has come, also missed days while the PC was off.
 * If the bank import already brought in the same payment (same amount, a few days around it,
 * the bank text contains the cost's match text), that transaction is linked instead of booking a second one.
 */
export async function ensureFixedCosts(today: string): Promise<number> {
  const due = await db.fixedCost.findMany({ where: { active: true, nextDay: { lte: today } } });
  let booked = 0;
  for (const c of due) {
    let day = c.nextDay;
    for (let guard = 0; day <= today && guard < 36; guard++) {
      const already = await db.transaction.findFirst({ where: { fixedCostId: c.id, day } });
      if (!already) {
        const match = (c.match || c.name).toLowerCase();
        const candidates = await db.transaction.findMany({
          where: { fixedCostId: null, importKey: { not: null }, day: { gte: addDays(day, -6), lte: addDays(day, 6) } },
        });
        const imported = candidates.find((t) => near(t.amount, c.amount) && (t.counterparty ?? "").toLowerCase().includes(match));
        if (imported) await db.transaction.update({ where: { id: imported.id }, data: { fixedCostId: c.id } });
        else {
          await db.transaction.create({ data: { day, amount: c.amount, categoryId: c.categoryId, note: c.name, fixedCostId: c.id } });
          booked++;
        }
      }
      day = nextOccurrence(day, c.interval, c.anchorDay);
    }
    await db.fixedCost.update({ where: { id: c.id }, data: { nextDay: day } });
  }
  return booked;
}

/** For the bank import: a booked fixed cost that this bank line pays, if any. */
export async function findBookedFixedCost(line: { day: string; amount: number; counterparty: string }) {
  if (line.amount >= 0) return null;
  const costs = await db.fixedCost.findMany();
  const name = line.counterparty.toLowerCase();
  for (const c of costs) {
    if (!near(-line.amount, c.amount) || !name.includes((c.match || c.name).toLowerCase())) continue;
    const tx = await db.transaction.findFirst({
      where: { fixedCostId: c.id, importKey: null, day: { gte: addDays(line.day, -6), lte: addDays(line.day, 6) } },
    });
    return { cost: c, tx };
  }
  return null;
}
