"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { syncKeyResults } from "@/lib/goals/sources";

function refresh() {
  revalidatePath("/goals");
  revalidatePath("/");
  revalidatePath("/business");
  revalidatePath("/habits");
}
// Reads Dutch numbers: "1.250" is one thousand two hundred fifty, "7,5" is seven and a half.
const n = (v: string | number | null | undefined) => {
  let t = String(v ?? "").trim().replace(/\s/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const x = Number(t);
  return Number.isFinite(x) ? x : NaN;
};

export async function saveGoal(input: { id?: string; year: number; title: string }) {
  const title = input.title.trim().slice(0, 120);
  if (!title) return { error: "Give the goal a title." };
  if (input.id) await db.goal.update({ where: { id: input.id }, data: { title } });
  else await db.goal.create({ data: { title, year: input.year } });
  refresh();
  return { ok: true };
}

export async function deleteGoal(id: string) {
  await db.goal.delete({ where: { id } }).catch(() => null);
  refresh();
}

export async function saveObjective(input: { id?: string; goalId: string; quarter: number; title: string }) {
  const title = input.title.trim().slice(0, 120);
  if (!title) return { error: "Give the objective a title." };
  const quarter = Math.min(Math.max(Math.round(input.quarter), 1), 4);
  if (input.id) await db.objective.update({ where: { id: input.id }, data: { title, quarter } });
  else await db.objective.create({ data: { title, quarter, goalId: input.goalId } });
  refresh();
  return { ok: true };
}

export async function deleteObjective(id: string) {
  await db.objective.delete({ where: { id } }).catch(() => null);
  refresh();
}

export async function saveKeyResult(input: {
  id?: string;
  objectiveId: string;
  title: string;
  startValue: string | number;
  target: string | number;
  current?: string | number;
  unit?: string;
  source?: string;
}) {
  const title = input.title.trim().slice(0, 120);
  const startValue = n(input.startValue) || 0;
  const target = n(input.target);
  const current = input.current === undefined || input.current === "" ? startValue : n(input.current);
  if (!title || Number.isNaN(target)) return { error: "Title and target are required." };
  if (target === startValue) return { error: "Target must be different from the start value." };
  const source = input.source && /^(trading_pnl|rule_days|savings|habit):[\w-]+$|^followers:(tiktok|linkedin)$|^videos_posted$/.test(input.source) ? input.source : null;
  const data = { title, startValue, target, current: Number.isNaN(current) ? startValue : current, unit: input.unit?.trim().slice(0, 20) || null, source };
  if (input.id) await db.keyResult.update({ where: { id: input.id }, data });
  else await db.keyResult.create({ data: { ...data, objectiveId: input.objectiveId } });
  if (source) await syncKeyResults();
  refresh();
  return { ok: true };
}

export async function setKeyResultCurrent(id: string, current: string | number) {
  const value = n(current);
  if (Number.isNaN(value)) return { error: "Enter a number." };
  const kr = await db.keyResult.findUnique({ where: { id }, select: { source: true } });
  if (kr?.source) return { error: "This key result fills itself. Edit it to type the number by hand." };
  await db.keyResult.update({ where: { id }, data: { current: value } });
  refresh();
  return { ok: true };
}

export async function deleteKeyResult(id: string) {
  await db.keyResult.delete({ where: { id } }).catch(() => null);
  refresh();
}

/** Sets which habits, projects and open tasks count towards a key result. */
export async function setKeyResultLinks(id: string, links: { habitIds: string[]; projectIds: string[]; taskIds: string[] }) {
  await db.$transaction([
    db.habit.updateMany({ where: { keyResultId: id, id: { notIn: links.habitIds } }, data: { keyResultId: null } }),
    db.habit.updateMany({ where: { id: { in: links.habitIds } }, data: { keyResultId: id } }),
    db.project.updateMany({ where: { keyResultId: id, id: { notIn: links.projectIds } }, data: { keyResultId: null } }),
    db.project.updateMany({ where: { id: { in: links.projectIds } }, data: { keyResultId: id } }),
    // Only open tasks are shown in the picker, so only unlink open ones.
    db.task.updateMany({ where: { keyResultId: id, done: false, id: { notIn: links.taskIds } }, data: { keyResultId: null } }),
    db.task.updateMany({ where: { id: { in: links.taskIds } }, data: { keyResultId: id } }),
  ]);
  refresh();
}

/** Adds a task for today that counts towards this key result. */
export async function addTaskForKeyResult(id: string, title: string) {
  const clean = title.trim().slice(0, 300);
  if (!clean) return { error: "Task is empty." };
  const day = todayKey();
  const last = await db.task.findFirst({ where: { day }, orderBy: { sortOrder: "desc" } });
  await db.task.create({ data: { title: clean, day, keyResultId: id, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  refresh();
  return { ok: true };
}
