"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { addDays, todayKey } from "@/lib/dates";

/**
 * Evening shutdown: move or drop today's unfinished tasks, pick tomorrow's top 3,
 * and write one line about the day.
 */
export async function finishShutdown(input: { moveIds: string[]; dropIds: string[]; topIds: string[]; newTasks: { title: string; top: boolean }[]; journal: string }) {
  const today = todayKey();
  const tomorrow = addDays(today, 1);
  const open = await db.task.findMany({ where: { day: today, done: false, recurringId: null }, select: { id: true, carriedFromDay: true } });
  const openIds = new Set(open.map((t) => t.id));
  const last = await db.task.findFirst({ where: { day: tomorrow }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  let order = (last?.sortOrder ?? -1) + 1;

  const moves = open.filter((t) => input.moveIds.includes(t.id));
  const drops = input.dropIds.filter((id) => openIds.has(id) && !input.moveIds.includes(id));
  const newTasks = input.newTasks.map((t) => ({ title: t.title.trim().slice(0, 300), top: t.top })).filter((t) => t.title).slice(0, 10);

  await db.$transaction([
    ...moves.map((t) =>
      db.task.update({
        where: { id: t.id },
        data: { day: tomorrow, sortOrder: order++, carriedFromDay: t.carriedFromDay ?? today, timesCarried: { increment: 1 }, isPriority: false },
      }),
    ),
    db.task.deleteMany({ where: { id: { in: drops }, done: false } }),
    ...newTasks.map((t) => db.task.create({ data: { title: t.title, day: tomorrow, sortOrder: order++ } })),
  ]);

  // Tomorrow's top 3: the picked tasks (existing or new), never more than 3.
  const created = newTasks.length
    ? await db.task.findMany({ where: { day: tomorrow, title: { in: newTasks.filter((t) => t.top).map((t) => t.title) } }, orderBy: { createdAt: "desc" }, select: { id: true } })
    : [];
  const top = [...input.topIds, ...created.map((t) => t.id)].slice(0, 3);
  if (top.length) {
    await db.task.updateMany({ where: { day: tomorrow, isPriority: true, id: { notIn: top } }, data: { isPriority: false } });
    await db.task.updateMany({ where: { day: tomorrow, id: { in: top } }, data: { isPriority: true } });
  }

  const line = input.journal.trim().slice(0, 1000);
  const note = await db.dailyNote.findUnique({ where: { day: today }, select: { journal: true } });
  const journal = line ? (note?.journal ? `${note.journal}\n\n${line}` : line).slice(0, 5000) : (note?.journal ?? null);
  await db.dailyNote.upsert({ where: { day: today }, create: { day: today, journal, shutdownAt: new Date() }, update: { journal, shutdownAt: new Date() } });

  revalidatePath("/");
  revalidatePath("/week");
  revalidatePath("/habits");
  return { ok: true, moved: moves.length, dropped: drops.length };
}

/** Opens the shutdown again (e.g. when you closed it by mistake). */
export async function reopenShutdown() {
  const day = todayKey();
  await db.dailyNote.updateMany({ where: { day }, data: { shutdownAt: null } });
  revalidatePath("/");
}
