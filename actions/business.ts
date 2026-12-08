"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

const STAGES = ["idea", "script", "filmed", "posted"] as const;
export type Stage = (typeof STAGES)[number];
const isDay = (d?: string | null) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);

function refresh() {
  revalidatePath("/business");
  revalidatePath("/social");
  revalidatePath("/");
}

// ---------- Content accounts ----------
export async function saveContentAccount(input: { id?: string; name: string; handle?: string }) {
  const name = input.name.trim().slice(0, 50);
  if (!name) return { error: "Give the account a name." };
  const handle = input.handle?.trim().replace(/^@/, "").slice(0, 50) || null;
  if (input.id) await db.contentAccount.update({ where: { id: input.id }, data: { name, handle } });
  else await db.contentAccount.create({ data: { name, handle } });
  refresh();
  return { ok: true };
}

export async function deleteContentAccount(id: string) {
  await db.contentAccount.delete({ where: { id } }).catch(() => null);
  refresh();
}

// ---------- Content items ----------
export async function saveContentItem(input: {
  id?: string;
  title: string;
  accountId?: string | null;
  stage?: Stage;
  script?: string | null;
  plannedDay?: string | null;
  postedDay?: string | null;
}) {
  const title = input.title.trim().slice(0, 150);
  if (!title) return { error: "Give the video a title." };
  const stage = STAGES.includes(input.stage as Stage) ? (input.stage as Stage) : "idea";
  const data = {
    title,
    accountId: input.accountId || null,
    stage,
    script: input.script?.trim().slice(0, 10000) || null,
    plannedDay: isDay(input.plannedDay) ? input.plannedDay! : null,
    postedDay: stage === "posted" ? (isDay(input.postedDay) ? input.postedDay! : todayKey()) : null,
  };
  if (input.id) await db.contentItem.update({ where: { id: input.id }, data });
  else await db.contentItem.create({ data });
  refresh();
  return { ok: true };
}

export async function moveContentItem(id: string, stage: Stage) {
  if (!STAGES.includes(stage)) return;
  const item = await db.contentItem.findUnique({ where: { id } });
  if (!item) return;
  await db.contentItem.update({
    where: { id },
    data: { stage, postedDay: stage === "posted" ? (item.postedDay ?? todayKey()) : null },
  });
  refresh();
}

export async function deleteContentItem(id: string) {
  await db.contentItem.delete({ where: { id } }).catch(() => null);
  refresh();
}

// ---------- Projects ----------
export async function saveProject(input: {
  id?: string;
  name: string;
  status: string;
  nextAction?: string | null;
  deadline?: string | null;
  keyResultId?: string | null;
}) {
  const name = input.name.trim().slice(0, 80);
  if (!name) return { error: "Give the project a name." };
  const data = {
    name,
    status: ["idea", "active", "paused", "done"].includes(input.status) ? input.status : "active",
    nextAction: input.nextAction?.trim().slice(0, 200) || null,
    deadline: isDay(input.deadline) ? input.deadline! : null,
    keyResultId: input.keyResultId || null,
  };
  if (input.id) await db.project.update({ where: { id: input.id }, data });
  else await db.project.create({ data });
  refresh();
  revalidatePath("/goals");
  return { ok: true };
}

export async function deleteProject(id: string) {
  await db.project.delete({ where: { id } }).catch(() => null);
  refresh();
}

// ---------- Inbox ----------
export async function addInboxItem(text: string) {
  const clean = text.trim().slice(0, 500);
  if (!clean) return { error: "Empty idea." };
  await db.inboxItem.create({ data: { text: clean } });
  refresh();
  return { ok: true };
}

export async function setInboxProcessed(id: string, processed: boolean) {
  await db.inboxItem.update({ where: { id }, data: { processed } });
  refresh();
}

export async function deleteInboxItem(id: string) {
  await db.inboxItem.delete({ where: { id } }).catch(() => null);
  refresh();
}

/** Turns an inbox idea into a task for today, a content idea or a project. */
export async function convertInboxItem(id: string, to: "task" | "content" | "project") {
  const item = await db.inboxItem.findUnique({ where: { id } });
  if (!item) return;
  const title = item.text.slice(0, 150);
  if (to === "task") {
    const day = todayKey();
    const last = await db.task.findFirst({ where: { day }, orderBy: { sortOrder: "desc" } });
    await db.task.create({ data: { title, day, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  } else if (to === "content") {
    await db.contentItem.create({ data: { title, stage: "idea" } });
  } else {
    await db.project.create({ data: { name: title.slice(0, 80), status: "idea" } });
  }
  await db.inboxItem.update({ where: { id }, data: { processed: true } });
  refresh();
}
