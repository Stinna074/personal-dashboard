"use server";

import { db } from "@/lib/db";
import { formatDay, todayKey, weekStart } from "@/lib/dates";
import { formatMoney as money } from "@/lib/format";
import { modulesOff } from "@/lib/modules";
import { birthdayLabel } from "@/lib/people";

export type SearchHit = {
  id: string;
  kind: "Task" | "Idea" | "Trade" | "Journal" | "Video" | "Project" | "Note" | "Person" | "Date" | "Reading";
  title: string;
  snippet: string;
  meta: string;
  href: string;
};

const TAKE = 6;

/** A short piece of text around the first match. */
function snippet(text: string | null | undefined, q: string, size = 90): string {
  if (!text) return "";
  const flat = text.replace(/\s+/g, " ").trim();
  const i = flat.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return flat.slice(0, size) + (flat.length > size ? "…" : "");
  const start = Math.max(0, i - 30);
  return (start ? "…" : "") + flat.slice(start, start + size) + (start + size < flat.length ? "…" : "");
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Searches tasks, notes, people, life admin, reading, journal, ideas, trades, videos and projects (only areas that are on). */
export async function search(query: string): Promise<SearchHit[]> {
  const q = query.trim().slice(0, 100);
  if (q.length < 2) return [];
  const has = { contains: q };
  const today = todayKey();

  const off = await modulesOff();
  const none = Promise.resolve([] as never[]);
  const [tasks, ideas, trades, notes, videos, projects, memos, people, admin, reading] = await Promise.all([
    db.task.findMany({ where: { title: has }, orderBy: { day: "desc" }, take: TAKE }),
    off.has("business") ? none : db.inboxItem.findMany({ where: { text: has }, orderBy: { createdAt: "desc" }, take: TAKE }),
    off.has("trading") ? none : db.trade.findMany({
      where: { OR: [{ notes: has }, { emotions: has }, { instrument: has }, { setup: { name: has } }] },
      orderBy: { day: "desc" },
      take: TAKE,
      include: { setup: { select: { name: true } } },
    }),
    db.dailyNote.findMany({ where: { OR: [{ journal: has }, { focus: has }] }, orderBy: { day: "desc" }, take: TAKE }),
    off.has("social") ? none : db.contentItem.findMany({ where: { OR: [{ title: has }, { script: has }] }, orderBy: { createdAt: "desc" }, take: TAKE }),
    off.has("business") ? none : db.project.findMany({ where: { OR: [{ name: has }, { nextAction: has }] }, orderBy: { createdAt: "desc" }, take: TAKE }),
    off.has("notes")
      ? none
      : db.note.findMany({ where: { OR: [{ title: has }, { body: has }, { items: { some: { text: has } } }] }, orderBy: { updatedAt: "desc" }, take: TAKE, include: { items: { where: { text: has }, take: 1 } } }),
    off.has("people") ? none : db.person.findMany({ where: { OR: [{ name: has }, { notes: has }] }, orderBy: { name: "asc" }, take: TAKE }),
    off.has("admin") ? none : db.adminItem.findMany({ where: { OR: [{ title: has }, { notes: has }] }, orderBy: { dueDay: "asc" }, take: TAKE }),
    off.has("reading") ? none : db.readingItem.findMany({ where: { OR: [{ title: has }, { author: has }, { notes: has }] }, orderBy: { updatedAt: "desc" }, take: TAKE }),
  ]);

  return [
    ...memos.map((n) => ({
      id: `memo-${n.id}`,
      kind: "Note" as const,
      title: n.title,
      snippet: n.items[0] ? n.items[0].text : snippet(n.body, q),
      meta: n.kind === "list" ? "List" : "Note",
      href: "/notes",
    })),
    ...people.map((p) => ({
      id: `person-${p.id}`,
      kind: "Person" as const,
      title: p.name,
      snippet: snippet(p.notes, q),
      meta: p.birthMonth ? `Birthday ${birthdayLabel(p)}` : "Person",
      href: "/people",
    })),
    ...admin.map((a) => ({
      id: `admin-${a.id}`,
      kind: "Date" as const,
      title: a.title,
      snippet: snippet(a.notes, q),
      meta: a.doneAt ? "Done" : formatDay(a.dueDay),
      href: "/life-admin",
    })),
    ...reading.map((r) => ({
      id: `reading-${r.id}`,
      kind: "Reading" as const,
      title: r.title,
      snippet: r.author ?? "",
      meta: r.status === "done" ? "Finished" : r.status === "doing" ? "Reading now" : "On your list",
      href: "/reading",
    })),
    ...tasks.map((t) => ({
      id: `task-${t.id}`,
      kind: "Task" as const,
      title: t.title,
      snippet: "",
      meta: `${t.done ? "Done" : "Open"} · ${formatDay(t.day)}`,
      href: t.day === today ? "/#tasks" : `/week?start=${weekStart(t.day)}`,
    })),
    ...ideas.map((i) => ({
      id: `idea-${i.id}`,
      kind: "Idea" as const,
      title: snippet(i.text, q, 70),
      snippet: "",
      meta: i.processed ? "Processed" : "Inbox",
      href: "/business",
    })),
    ...trades.map((t) => ({
      id: `trade-${t.id}`,
      kind: "Trade" as const,
      title: `${t.instrument} ${t.direction}${t.setup ? ` · ${t.setup.name}` : ""}`,
      snippet: snippet(t.notes || t.emotions, q),
      meta: `${formatDay(t.day)} · ${money(t.pnl, "USD", { sign: true, maxDecimals: 2 })}`,
      href: "/trading",
    })),
    ...notes.map((n) => ({
      id: `note-${n.day}`,
      kind: "Journal" as const,
      title: formatDay(n.day),
      snippet: snippet(n.journal?.toLowerCase().includes(q.toLowerCase()) ? n.journal : n.focus, q),
      meta: "Journal",
      href: `/habits?day=${n.day}#health-log`,
    })),
    ...videos.map((v) => ({
      id: `video-${v.id}`,
      kind: "Video" as const,
      title: v.title,
      snippet: snippet(v.script, q),
      meta: cap(v.stage),
      href: "/social",
    })),
    ...projects.map((p) => ({
      id: `project-${p.id}`,
      kind: "Project" as const,
      title: p.name,
      snippet: p.nextAction ? `Next: ${snippet(p.nextAction, q)}` : "",
      meta: cap(p.status),
      href: "/business",
    })),
  ];
}
