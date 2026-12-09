"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

const KINDS = ["book", "course", "podcast", "article", "other"];
const STATUSES = ["want", "doing", "done"];

function refresh() {
  revalidatePath("/reading");
  revalidatePath("/goals");
}

const posInt = (v: unknown, max = 100_000) => {
  const n = Number(v);
  return v !== "" && v !== null && v !== undefined && Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};

export async function saveReadingItem(input: {
  id?: string;
  title: string;
  author?: string;
  kind?: string;
  status?: string;
  current?: number | string | null;
  total?: number | string | null;
  rating?: number | string | null;
  notes?: string;
}) {
  const title = input.title.trim().slice(0, 200);
  if (!title) return { error: "Fill in the title." };
  const status = STATUSES.includes(input.status ?? "") ? input.status! : "want";
  const total = posInt(input.total);
  let current = posInt(input.current);
  if (total !== null && current !== null && current > total) current = total;
  const rating = posInt(input.rating, 5);
  const existing = input.id ? await db.readingItem.findUnique({ where: { id: input.id } }) : null;
  const today = todayKey();
  const data = {
    title,
    author: input.author?.trim().slice(0, 120) || null,
    kind: KINDS.includes(input.kind ?? "") ? input.kind! : "book",
    status,
    current,
    total,
    rating: rating && rating >= 1 ? rating : null,
    notes: input.notes?.trim().slice(0, 5000) || null,
    startedOn: existing?.startedOn ?? (status !== "want" ? today : null),
    finishedOn: status === "done" ? (existing?.finishedOn ?? today) : null,
  };
  if (input.id) await db.readingItem.update({ where: { id: input.id }, data });
  else await db.readingItem.create({ data });
  refresh();
  return { ok: true };
}

export async function setReadingStatus(id: string, status: "want" | "doing" | "done") {
  const item = await db.readingItem.findUnique({ where: { id } });
  if (!item || !STATUSES.includes(status)) return;
  const today = todayKey();
  await db.readingItem.update({
    where: { id },
    data: {
      status,
      startedOn: item.startedOn ?? (status !== "want" ? today : null),
      finishedOn: status === "done" ? today : null,
      current: status === "done" && item.total ? item.total : item.current,
    },
  });
  refresh();
}

export async function setReadingProgress(id: string, current: number) {
  const item = await db.readingItem.findUnique({ where: { id } });
  if (!item || !Number.isInteger(current) || current < 0) return;
  const value = item.total ? Math.min(current, item.total) : current;
  await db.readingItem.update({ where: { id }, data: { current: value } });
  refresh();
}

export async function deleteReadingItem(id: string) {
  await db.readingItem.delete({ where: { id } }).catch(() => null);
  refresh();
}
