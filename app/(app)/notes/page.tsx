import { db } from "@/lib/db";
import { NotesBoard } from "@/components/notes/notes-board";

export const metadata = { title: "Notes & lists" };

export default async function NotesPage() {
  const notes = await db.note.findMany({
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
  });
  return (
    <NotesBoard
      notes={notes.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        kind: n.kind === "list" ? "list" : "note",
        pinned: n.pinned,
        updatedAt: n.updatedAt.toISOString(),
        items: n.items.map((i) => ({ id: i.id, text: i.text, done: i.done })),
      }))}
    />
  );
}
