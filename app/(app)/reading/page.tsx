import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { ReadingBoard } from "@/components/reading/reading-board";

export const metadata = { title: "Reading & learning" };

export default async function ReadingPage() {
  const items = await db.readingItem.findMany({ orderBy: [{ updatedAt: "desc" }] });
  return (
    <ReadingBoard
      year={todayKey().slice(0, 4)}
      items={items.map((i) => ({
        id: i.id,
        title: i.title,
        author: i.author,
        kind: i.kind,
        status: i.status as "want" | "doing" | "done",
        current: i.current,
        total: i.total,
        rating: i.rating,
        notes: i.notes,
        finishedOn: i.finishedOn,
      }))}
    />
  );
}
