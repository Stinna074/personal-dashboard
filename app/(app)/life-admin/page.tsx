import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { AdminBoard } from "@/components/life-admin/admin-board";

export const metadata = { title: "Life admin" };

export default async function LifeAdminPage() {
  const items = await db.adminItem.findMany({ orderBy: { dueDay: "asc" } });
  return (
    <AdminBoard
      today={todayKey()}
      items={items.map((i) => ({
        id: i.id,
        title: i.title,
        category: i.category,
        dueDay: i.dueDay,
        repeatMonths: i.repeatMonths,
        remindDays: i.remindDays,
        notes: i.notes,
        doneAt: i.doneAt ? i.doneAt.toISOString() : null,
      }))}
    />
  );
}
