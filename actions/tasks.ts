"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

const MAX_PRIORITIES = 3;

async function nextSortOrder(day: string) {
  const last = await db.task.findFirst({ where: { day }, orderBy: { sortOrder: "desc" } });
  return (last?.sortOrder ?? -1) + 1;
}

export async function addTask(title: string, options: { priority?: boolean; day?: string } = {}) {
  const clean = title.trim();
  if (!clean) return { error: "Task is empty." };
  const day = options.day ?? todayKey();

  let isPriority = false;
  if (options.priority) {
    const count = await db.task.count({ where: { day, isPriority: true } });
    isPriority = count < MAX_PRIORITIES;
  }

  await db.task.create({
    data: { title: clean.slice(0, 300), day, isPriority, sortOrder: await nextSortOrder(day) },
  });
  revalidatePath("/");
  revalidatePath("/week");
  return { ok: true, priorityFull: options.priority && !isPriority };
}

export async function toggleTask(id: string) {
  const task = await db.task.findUnique({ where: { id } });
  if (!task) return;
  await db.task.update({
    where: { id },
    data: { done: !task.done, doneAt: task.done ? null : new Date() },
  });
  revalidatePath("/");
  revalidatePath("/week");
}

export async function renameTask(id: string, title: string) {
  const clean = title.trim();
  if (!clean) return;
  await db.task.update({ where: { id }, data: { title: clean.slice(0, 300) } });
  revalidatePath("/");
}

export async function deleteTask(id: string) {
  await db.task.delete({ where: { id } }).catch(() => null);
  revalidatePath("/");
  revalidatePath("/week");
}

/** Star or unstar a task as one of today's top 3. */
export async function togglePriority(id: string) {
  const task = await db.task.findUnique({ where: { id } });
  if (!task) return { error: "Task not found." };
  if (!task.isPriority) {
    const count = await db.task.count({ where: { day: task.day, isPriority: true } });
    if (count >= MAX_PRIORITIES) return { error: "You already have 3 priorities. Unstar one first." };
  }
  await db.task.update({ where: { id }, data: { isPriority: !task.isPriority } });
  revalidatePath("/");
  return { ok: true };
}

/** Saves a new order after drag and drop. */
export async function reorderTasks(ids: string[]) {
  await db.$transaction(ids.map((id, index) => db.task.update({ where: { id }, data: { sortOrder: index } })));
  revalidatePath("/");
}

/** Moves unfinished tasks from earlier days to today. Pass ids to move only some. */
export async function carryOverTasks(ids?: string[]) {
  const today = todayKey();
  const old = await db.task.findMany({
    // A missed repeating task is not carried over: it simply comes back on its next day.
    where: { day: { lt: today }, done: false, recurringId: null, ...(ids ? { id: { in: ids } } : {}) },
    orderBy: [{ day: "asc" }, { sortOrder: "asc" }],
  });
  let order = await nextSortOrder(today);
  await db.$transaction(
    old.map((t) =>
      db.task.update({
        where: { id: t.id },
        data: {
          day: today,
          sortOrder: order++,
          carriedFromDay: t.carriedFromDay ?? t.day,
          timesCarried: { increment: 1 },
          // Priorities are chosen fresh each morning.
          isPriority: false,
        },
      }),
    ),
  );
  revalidatePath("/");
}

/** Drops unfinished old tasks you no longer want (deletes them). */
export async function dismissOldTasks(ids: string[]) {
  await db.task.deleteMany({ where: { id: { in: ids }, done: false } });
  revalidatePath("/");
}

// ---------- Repeating tasks ----------

export async function saveRecurringTask(input: { id?: string; title: string; rule: string; startDay?: string }) {
  const { validRule } = await import("@/lib/recurring");
  const title = input.title.trim().slice(0, 300);
  if (!title) return { error: "Give the task a name." };
  if (!validRule(input.rule)) return { error: "Pick when it repeats." };
  const today = todayKey();
  const startDay = input.startDay && /^\d{4}-\d{2}-\d{2}$/.test(input.startDay) ? input.startDay : today;
  if (input.id) {
    await db.recurringTask.update({ where: { id: input.id }, data: { title, rule: input.rule, startDay } });
  } else {
    await db.recurringTask.create({ data: { title, rule: input.rule, startDay } });
  }
  revalidatePath("/");
  revalidatePath("/week");
  return { ok: true };
}

export async function deleteRecurringTask(id: string) {
  // Tasks already made from it stay; only future repeats stop.
  await db.recurringTask.delete({ where: { id } }).catch(() => null);
  revalidatePath("/");
  revalidatePath("/week");
}

/** Moves a task to another day (from the week view). */
export async function moveTask(id: string, day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  await db.task.update({ where: { id }, data: { day, isPriority: false } });
  revalidatePath("/");
  revalidatePath("/week");
}
