"use server";

import { db } from "@/lib/db";
import { formatDay, todayKey, weekStart } from "@/lib/dates";
import { formatMoney as money } from "@/lib/format";

export type SearchHit = { id: string; kind: "Task" | "Idea" | "Trade" | "Journal" | "Video" | "Project"; title: string; snippet: string; meta: string; href: string };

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

/** Searches tasks, ideas, trades, journal, videos and projects. */
export async function search(query: string): Promise<SearchHit[]> {
  const q = query.trim().slice(0, 100);
  if (q.length < 2) return [];
  const has = { contains: q };
  const today = todayKey();

  const [tasks, ideas, trades, notes, videos, projects] = await Promise.all([
    db.task.findMany({ where: { title: has }, orderBy: { day: "desc" }, take: TAKE }),
    db.inboxItem.findMany({ where: { text: has }, orderBy: { createdAt: "desc" }, take: TAKE }),
    db.trade.findMany({
      where: { OR: [{ notes: has }, { emotions: has }, { instrument: has }, { setup: { name: has } }] },
      orderBy: { day: "desc" },
      take: TAKE,
      include: { setup: { select: { name: true } } },
    }),
    db.dailyNote.findMany({ where: { OR: [{ journal: has }, { focus: has }] }, orderBy: { day: "desc" }, take: TAKE }),
    db.contentItem.findMany({ where: { OR: [{ title: has }, { script: has }] }, orderBy: { createdAt: "desc" }, take: TAKE }),
    db.project.findMany({ where: { OR: [{ name: has }, { nextAction: has }] }, orderBy: { createdAt: "desc" }, take: TAKE }),
  ]);

  return [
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
