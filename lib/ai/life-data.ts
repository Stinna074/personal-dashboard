import "server-only";
import { db } from "@/lib/db";
import { addDays, todayKey } from "@/lib/dates";
import { contactOverdue, nextBirthday } from "@/lib/people";
import { adminStatus, daysUntil } from "@/lib/life-admin";
import { getNetWorth } from "@/lib/net-worth";

/** People, life admin, notes, reading, focus, mood and net worth, for the assistant. */
export async function readLife() {
  const today = todayKey();
  const from = addDays(today, -13);
  const [people, admin, notes, reading, focus, days] = await Promise.all([
    db.person.findMany(),
    db.adminItem.findMany({ orderBy: { dueDay: "asc" } }),
    db.note.findMany({ orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }], take: 30, include: { items: { orderBy: { sortOrder: "asc" } } } }),
    db.readingItem.findMany({ orderBy: { updatedAt: "desc" }, take: 40 }),
    db.focusSession.findMany({ where: { day: { gte: from } }, orderBy: { day: "asc" } }),
    db.dailyNote.findMany({ where: { day: { gte: from } }, select: { day: true, mood: true, energy: true }, orderBy: { day: "asc" } }),
  ]);
  const netWorth = await getNetWorth({ withPortfolio: false });
  return {
    today,
    people: people.map((p) => {
      const b = nextBirthday(p, today);
      return {
        name: p.name,
        relation: p.relation,
        nextBirthday: b ? { day: b.day, inDays: b.inDays, turns: b.turns } : null,
        keepInTouchEveryDays: p.contactEvery,
        lastContact: p.lastContact,
        daysOverdueToContact: contactOverdue(p, today),
        notes: p.notes,
      };
    }),
    lifeAdmin: admin.map((a) => ({ title: a.title, category: a.category, dueDay: a.dueDay, daysUntil: daysUntil(a.dueDay, today), status: adminStatus(a, today), repeatsEveryMonths: a.repeatMonths, notes: a.notes })),
    notes: notes.map((n) => ({
      title: n.title,
      kind: n.kind,
      pinned: n.pinned,
      text: n.kind === "note" ? (n.body ?? "").slice(0, 600) : undefined,
      openItems: n.kind === "list" ? n.items.filter((i) => !i.done).map((i) => i.text).slice(0, 40) : undefined,
    })),
    reading: reading.map((r) => ({ title: r.title, author: r.author, kind: r.kind, status: r.status, progress: r.total ? `${r.current ?? 0}/${r.total}` : r.current, rating: r.rating, finishedOn: r.finishedOn })),
    focusMinutesLast14Days: focus.reduce((s, f) => s + f.minutes, 0),
    focusByDay: Object.fromEntries(focus.reduce((m, f) => m.set(f.day, (m.get(f.day) ?? 0) + f.minutes), new Map<string, number>())),
    moodAndEnergyLast14Days: days.filter((d) => d.mood || d.energy).map((d) => ({ day: d.day, mood: d.mood, energy: d.energy, scale: "1 low to 5 great" })),
    netWorthEur: netWorth.parts.length ? { total: netWorth.total, own: netWorth.assets, owe: netWorth.debts, note: "Portfolio value left out here; see get_money or the Portfolio page." } : null,
  };
}
