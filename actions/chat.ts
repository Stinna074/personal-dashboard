"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { parseMeta, type Proposal } from "@/lib/ai/proposals";

const MAX_PRIORITIES = 3;

async function updateProposal(messageId: string, proposalId: string, fn: (p: Proposal) => Promise<Proposal>) {
  const msg = await db.chatMessage.findUnique({ where: { id: messageId } });
  if (!msg) return { error: "Message not found." };
  const meta = parseMeta(msg.meta);
  const list = meta.proposals ?? [];
  const index = list.findIndex((p) => p.id === proposalId);
  if (index === -1) return { error: "Suggestion not found." };
  if (list[index].status !== "pending") return { proposal: list[index] };
  list[index] = await fn(list[index]);
  await db.chatMessage.update({ where: { id: messageId }, data: { meta: JSON.stringify({ ...meta, proposals: list }) } });
  return { proposal: list[index] };
}

/** Saves a task or journal entry the assistant suggested. Only runs when you press Confirm. */
export async function confirmProposal(messageId: string, proposalId: string) {
  const result = await updateProposal(messageId, proposalId, async (p) => {
    if (p.kind === "task") {
      let isPriority = false;
      if (p.top3) isPriority = (await db.task.count({ where: { day: p.day, isPriority: true } })) < MAX_PRIORITIES;
      const last = await db.task.findFirst({ where: { day: p.day }, orderBy: { sortOrder: "desc" } });
      await db.task.create({ data: { title: p.title.slice(0, 300), day: p.day, isPriority, sortOrder: (last?.sortOrder ?? -1) + 1 } });
      return { ...p, status: "saved", note: p.top3 && !isPriority ? "Top 3 was full, added as a normal task." : undefined };
    }
    const note = await db.dailyNote.findUnique({ where: { day: p.day } });
    const journal = note?.journal?.trim() ? `${note.journal.trim()}\n\n${p.text}` : p.text;
    await db.dailyNote.upsert({ where: { day: p.day }, create: { day: p.day, journal }, update: { journal } });
    return { ...p, status: "saved" };
  });
  revalidatePath("/", "layout");
  return result;
}

export async function dismissProposal(messageId: string, proposalId: string) {
  return updateProposal(messageId, proposalId, async (p) => ({ ...p, status: "dismissed" }));
}
