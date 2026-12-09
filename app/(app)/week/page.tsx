import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Repeat } from "lucide-react";
import { db } from "@/lib/db";
import { addDays, formatDay, todayKey, weekStart } from "@/lib/dates";
import { getAgenda } from "@/lib/calendar";
import { ensureRecurringTasks, plannedRepeats, ruleLabel } from "@/lib/recurring";
import { isoWeekNumber } from "@/lib/review";
import { Card, PageHeader } from "@/components/ui";
import { WeekBoard, type WeekDay } from "@/components/week/week-board";
import { RepeatingTasks } from "@/components/week/repeating-tasks";
import { focusMinutesByDay } from "@/lib/focus";

export const dynamic = "force-dynamic";

export default async function WeekPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const params = await searchParams;
  const today = todayKey();
  const thisWeek = weekStart(today);
  const start = params.start && /^\d{4}-\d{2}-\d{2}$/.test(params.start) ? weekStart(params.start) : thisWeek;
  const end = addDays(start, 6);

  await ensureRecurringTasks(today);
  const [tasks, repeats, agenda, rules, focus] = await Promise.all([
    db.task.findMany({ where: { day: { gte: start, lte: end } }, orderBy: [{ day: "asc" }, { done: "asc" }, { sortOrder: "asc" }] }),
    plannedRepeats(start, 7, today),
    getAgenda(start, 7),
    db.recurringTask.findMany({ orderBy: { createdAt: "asc" } }),
    focusMinutesByDay(start, end),
  ]);

  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    return {
      day,
      isToday: day === today,
      isPast: day < today,
      focusMinutes: focus.get(day) ?? 0,
      tasks: tasks
        .filter((t) => t.day === day)
        .map((t) => ({ id: t.id, title: t.title, done: t.done, priority: t.isPriority, repeats: !!t.recurringId })),
      planned: repeats.filter((r) => r.day === day).map((r) => ({ id: `${r.id}:${day}`, title: r.title })),
      events:
        agenda.status === "ok"
          ? agenda.events
              .filter((e) => e.day === day)
              .map((e) => ({ id: e.id, title: e.title, time: e.allDay ? "All day" : e.startTime ?? "", color: e.color }))
          : [],
    };
  });

  const nav = "rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg";

  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader
        title="Week"
        subtitle="Plan tasks for the coming days. Repeating tasks show up by themselves on their day."
        actions={
          <div className="glass flex items-center gap-1 rounded-full p-1">
            <Link href={`/week?start=${addDays(start, -7)}`} aria-label="Previous week" className={nav}>
              <ChevronLeft size={18} />
            </Link>
            <div className="px-1 text-center leading-tight">
              <div className="font-semibold">Week {isoWeekNumber(start)}</div>
              <div className="text-xs text-muted tabular-nums">
                {formatDay(start).slice(0, 5)} – {formatDay(end)}
              </div>
            </div>
            <Link href={`/week?start=${addDays(start, 7)}`} aria-label="Next week" className={nav}>
              <ChevronRight size={18} />
            </Link>
            {start !== thisWeek && (
              <Link href="/week" className="rounded-full px-3 py-1 text-xs text-muted hover:bg-card-hover hover:text-fg">
                This week
              </Link>
            )}
          </div>
        }
      />

      <WeekBoard days={days} />

      {agenda.status === "not-configured" && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <CalendarDays size={14} /> Calendar events appear here once your iCloud calendar is connected (see README).
        </p>
      )}

      <Card
        title={
          <>
            <Repeat size={14} /> Repeating tasks
          </>
        }
        subtitle="Made fresh on their day. A missed one is not carried over, it simply comes back next time."
      >
        <RepeatingTasks
          today={today}
          rules={rules.map((r) => ({ id: r.id, title: r.title, rule: r.rule, label: ruleLabel(r.rule), startDay: r.startDay }))}
        />
      </Card>
    </div>
  );
}
