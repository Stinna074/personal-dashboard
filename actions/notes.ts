"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";

function refresh() {
  revalidatePath("/notes");
  revalidatePath("/");
}

export async function createNote(input: { title: string; kind?: "note" | "list"; body?: string; items?: string[]; pinned?: boolean }) {
  const kind = input.kind === "list" ? "list" : "note";
  const title = input.title.trim().slice(0, 120) || (kind === "list" ? "New list" : "New note");
  const items = (input.items ?? []).map((t) => t.trim()).filter(Boolean).slice(0, 200);
  const note = await db.note.create({
    data: {
      title,
      kind,
      body: input.body?.trim().slice(0, 20_000) || null,
      pinned: !!input.pinned,
      items: { create: items.map((text, i) => ({ text: text.slice(0, 300), sortOrder: i })) },
    },
  });
  refresh();
  return { id: note.id };
}

export async function updateNote(id: string, input: { title?: string; body?: string | null }) {
  const data: { title?: string; body?: string | null } = {};
  if (input.title !== undefined) data.title = input.title.trim().slice(0, 120) || "Untitled";
  if (input.body !== undefined) data.body = input.body?.slice(0, 20_000) || null;
  await db.note.update({ where: { id }, data }).catch(() => null);
  refresh();
}

export async function togglePin(id: string) {
  const note = await db.note.findUnique({ where: { id }, select: { pinned: true } });
  if (!note) return;
  await db.note.update({ where: { id }, data: { pinned: !note.pinned } });
  refresh();
}

export async function deleteNote(id: string) {
  await db.note.delete({ where: { id } }).catch(() => null);
  refresh();
}

export async function addNoteItem(noteId: string, text: string) {
  const clean = text.trim().slice(0, 300);
  if (!clean) return;
  const last = await db.noteItem.findFirst({ where: { noteId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  await db.noteItem.create({ data: { noteId, text: clean, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  await db.note.update({ where: { id: noteId }, data: { updatedAt: new Date() } }).catch(() => null);
  refresh();
}

export async function toggleNoteItem(id: string) {
  const item = await db.noteItem.findUnique({ where: { id }, select: { done: true } });
  if (!item) return;
  await db.noteItem.update({ where: { id }, data: { done: !item.done } });
  refresh();
}

export async function deleteNoteItem(id: string) {
  await db.noteItem.delete({ where: { id } }).catch(() => null);
  refresh();
}

/** Removes ticked-off items, or unticks them all so a list can be used again (packing lists). */
export async function resetListItems(noteId: string, mode: "clear" | "untick") {
  if (mode === "clear") await db.noteItem.deleteMany({ where: { noteId, done: true } });
  else await db.noteItem.updateMany({ where: { noteId }, data: { done: false } });
  refresh();
}
