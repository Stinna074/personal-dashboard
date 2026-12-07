import { Flame, Moon, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { addDays, addMonths, formatDayLong, formatMonth, todayKey } from "@/lib/dates";
import { dailyConsistency, getHabits, monthHeatmap } from "@/lib/stats/habits";
import { Card, PageHeader, WidePage, statRow } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { HabitChecklist } from "@/components/habits/habit-checklist";
import { HabitHeatmap } from "@/components/habits/habit-heatmap";
import { HabitManager } from "@/components/habits/habit-manager";
import { HealthLog } from "@/components/habits/health-log";

type Search = { month?: string; habit?: string; day?: string };

export default async function HabitsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const today = todayKey();
  const thisMonth = today.slice(0, 7);
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) && params.month <= thisMonth ? params.month : thisMonth;
  const logDay = params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) && params.day <= today ? params.day : today;

  const [allHabits, note, workouts, sleepRows] = await Promise.all([
    getHabits(today, { includeArchived: true }),
    db.dailyNote.findUnique({ where: { day: logDay } }),
    db.workout.findMany({ where: { day: logDay }, orderBy: { createdAt: "asc" } }),
    db.dailyNote.findMany({ where: { day: { gte: addDays(today, -13), lte: today } }, select: { day: true, sleepHours: true } }),
  ]);
  const habits = allHabits.filter((h) => h.active);
  const daily = habits.filter((h) => h.frequency === "daily");
  const weekly = habits.filter((h) => h.frequency === "weekly");
  const selected = habits.find((h) => h.id === params.habit) ?? null;

  // Links keep the other choices on the page.
  const href = (change: Partial<Search>) => {
    const next = { month, habit: selected?.id, day: logDay, ...change };
    const q = new URLSearchParams();
    if (next.month && next.month !== thisMonth) q.set("month", next.month);
    if (next.habit) q.set("habit", next.habit);
    if (next.day && next.day !== today) q.set("day", next.day);
    const s = q.toString();
    return `/habits${s ? `?${s}` : ""}`;
  };

  // Stats
  const consistency = dailyConsistency(habits, today, 14);
  const doneToday = daily.filter((h) => h.doneToday).length;
  const best = [...daily].sort((a, b) => b.streak - a.streak)[0];
  const checkIns = consistency.map((c) => ({ label: c.label, value: habits.filter((h) => h.days.includes(c.day)).length }));
  const avg14 = Math.round(consistency.reduce((s, d) => s + d.value, 0) / consistency.length);
  const sleepPoints = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(today, i - 13);
    const hours = sleepRows.find((r) => r.day === day)?.sleepHours ?? 0;
    return { label: day.split("-").reverse().join("-").slice(0, 5), value: hours };
  });
  const sleepLogged = sleepPoints.slice(-7).filter((p) => p.value > 0);
  const avgSleep = sleepLogged.length ? sleepLogged.reduce((s, p) => s + p.value, 0) / sleepLogged.length : 0;

  const toChecklist = (list: typeof habits) =>
    list.map((h) => ({
      id: h.id,
      name: h.name,
      frequency: h.frequency,
      targetPerWeek: h.targetPerWeek,
      doneToday: h.doneToday,
      weekCount: h.weekCount,
      streak: h.streak,
      last7: h.last7,
    }));

  return (
    <WidePage
      aside={
        <>
      <PageHeader title="Habits & health" subtitle={`${formatDayLong(today)} · daily check-offs, sleep, workouts and journal`} />

      <div className={statRow}>
        <StatCard
          icon={<Flame size={16} />}
          title="Daily habits today"
          value={`${doneToday}/${daily.length}`}
          note={`14-day average ${avg14}% of daily habits done`}
          trend={daily.length && (doneToday / daily.length) * 100 >= avg14 ? "up" : "down"}
          chart={{ kind: "area", color: "var(--c1)", unit: "%", max: 100, points: consistency }}
        />
        <StatCard
          icon={<Trophy size={16} />}
          highlight
          title="Best streak"
          value={best ? `${best.streak} ${best.streak === 1 ? "day" : "days"}` : "–"}
          note={best ? `${best.name} · bars: check-ins per day` : "No daily habits yet"}
          chart={{ kind: "bar", color: "var(--c2)", unit: " check-ins", points: checkIns }}
        />
        <StatCard
          icon={<Moon size={16} />}
          title="Average sleep"
          value={avgSleep ? `${avgSleep.toFixed(1).replace(".", ",")} h` : "–"}
          note="Last 7 nights · chart shows 14 nights"
          chart={{ kind: "bar", color: "var(--c3)", unit: " h", points: sleepPoints }}
        />
      </div>
        </>
      }
    >
        <div className="space-y-6 xl:col-span-7 uw:col-span-4">
          <Card title="Today" action={<span className="text-sm text-muted">{doneToday} of {daily.length} done</span>}>
            <HabitChecklist habits={toChecklist(daily)} />
          </Card>
          {weekly.length > 0 && (
            <Card title="This week">
              <HabitChecklist habits={toChecklist(weekly)} />
            </Card>
          )}
        </div>
        <div className="xl:col-span-5 uw:col-span-4">
          <Card title="Monthly heatmap">
            <HabitHeatmap
              cells={monthHeatmap(habits, month, today, selected?.id)}
              monthLabel={formatMonth(month)}
              prevHref={href({ month: addMonths(month, -1) })}
              nextHref={month < thisMonth ? href({ month: addMonths(month, 1) }) : null}
              filters={[
                { label: "All daily habits", href: href({ habit: undefined }), active: !selected },
                ...habits.map((h) => ({ label: h.name, href: href({ habit: h.id }), active: selected?.id === h.id })),
              ]}
              selectedHabit={selected ? { id: selected.id, name: selected.name } : null}
            />
          </Card>
        </div>

      <Card title="Health log" className="xl:col-span-12 uw:col-span-4">
        <HealthLog
          day={logDay}
          dayLabel={logDay === today ? `Today · ${formatDayLong(logDay).split(" ")[1]}` : formatDayLong(logDay)}
          prevHref={href({ day: addDays(logDay, -1) })}
          nextHref={logDay < today ? href({ day: addDays(logDay, 1) }) : null}
          sleepHours={note?.sleepHours ?? null}
          sleepQuality={note?.sleepQuality ?? null}
          journal={note?.journal ?? ""}
          workouts={workouts.map((w) => ({ id: w.id, type: w.type, minutes: w.minutes, notes: w.notes }))}
        />
      </Card>

      <Card title="Manage habits" className="xl:col-span-12">
        <HabitManager
          habits={allHabits.map((h) => ({ id: h.id, name: h.name, frequency: h.frequency, targetPerWeek: h.targetPerWeek, active: h.active }))}
        />
      </Card>
    </WidePage>
  );
}
