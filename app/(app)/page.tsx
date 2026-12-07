import { db } from "@/lib/db";
import { addDays, dayOfYear, formatDay, formatDayLong, greeting, todayKey } from "@/lib/dates";
import { getWeather, WEATHER_PLACE } from "@/lib/weather";
import { quoteForDay } from "@/lib/quotes";
import { doneStreak, taskHistory } from "@/lib/stats/tasks";
import { getHabits } from "@/lib/stats/habits";
import { HabitChecklist } from "@/components/habits/habit-checklist";
import Link from "next/link";
import { Suspense } from "react";
import { defaultReviewWeek, isoWeekNumber } from "@/lib/review";
import { Agenda } from "@/components/today/agenda";
import { MorningBrief } from "@/components/today/morning-brief";
import { Card, PageHeader, pillPrimary, pillSecondary } from "@/components/ui";
import { FocusInput } from "@/components/today/focus-input";
import { TaskBoard } from "@/components/today/task-board";
import { CarryOver } from "@/components/today/carry-over";
import { StatCard } from "@/components/stat-card";
import { Ring } from "@/components/charts/ring";
import { ArrowRight, CalendarCheck, CalendarDays, CircleCheck, Flame, ListChecks, Quote, Sparkles, Star } from "lucide-react";
import { QuickAddButton } from "@/components/shell/quick-add-button";

export default async function TodayPage() {
  const today = todayKey();
  const reviewWeek = defaultReviewWeek(today);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const [note, tasks, oldTasks, weather, history, streak, habits, savedReview] = await Promise.all([
    db.dailyNote.findUnique({ where: { day: today } }),
    db.task.findMany({ where: { day: today }, orderBy: { sortOrder: "asc" }, include: { keyResult: { select: { title: true } } } }),
    db.task.findMany({ where: { day: { lt: today }, done: false }, orderBy: [{ day: "asc" }, { sortOrder: "asc" }] }),
    getWeather(),
    taskHistory(today, 7),
    doneStreak(today),
    getHabits(today),
    db.weeklyReview.findUnique({ where: { weekStart: reviewWeek }, select: { id: true } }),
  ]);
  const reviewDue = !savedReview && (weekday === 0 || weekday === 1); // Sunday, or Monday if you missed it
  const dailyHabits = habits.filter((h) => h.frequency === "daily");
  const habitsDone = dailyHabits.filter((h) => h.doneToday).length;
  const quote = quoteForDay(dayOfYear(today));
  const name = process.env.USER_NAME ?? "Stijn";

  const todayStat = history.at(-1)!;
  const weekDone = history.reduce((s, d) => s + d.done, 0);
  const prevWeek = history.slice(0, -1);
  const avgCompletion = prevWeek.length ? Math.round(prevWeek.reduce((s, d) => s + d.completion, 0) / prevWeek.length) : 0;
  const prioDone = tasks.filter((t) => t.isPriority && t.done).length;
  const prioTotal = tasks.filter((t) => t.isPriority).length;

  const openCount = tasks.filter((t) => !t.done).length;
  const attention = openCount + oldTasks.length + (reviewDue ? 1 : 0);
  const monday = addDays(today, -((weekday + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const [y, m, d] = today.split("-").map(Number);
  const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  const weekdayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));

  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader
        title={`${greeting()}, ${name}`}
        subtitle={`${formatDayLong(today)} · week ${isoWeekNumber(today)} · ${attention === 0 ? "nothing needs your attention" : `${attention} ${attention === 1 ? "thing needs" : "things need"} your attention`}`}
        actions={
          <>
            <Link href="/review" className={pillSecondary}>
              <CalendarCheck size={15} /> Weekly review
            </Link>
            <QuickAddButton label="New task" className={pillPrimary} />
          </>
        }
      />

      {/* Ultrawide: focus card, date card and the four numbers share one row. */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 uw:gap-8">
        {/* Focus card */}
        <section className="bg-brand card-shadow relative overflow-hidden rounded-3xl p-6 md:p-8 xl:col-span-8 uw:col-span-5">
          <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-gradient-to-br from-[#a8441e]/45 to-transparent blur-2xl dark:from-[#c9a27e]/50" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-gradient-to-tr from-[#c9a27e]/25 to-transparent blur-3xl" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-2 rounded-full bg-on-ink/12 px-3 py-1 text-xs font-medium">
                <span className="size-1.5 rounded-full bg-[#e8875a]" /> Week {isoWeekNumber(today)} · {habitsDone}/{dailyHabits.length} habits done
              </span>
              <p className="mt-5 text-lg opacity-80">
                Today&apos;s <span className="accent-serif px-0.5 text-2xl">one</span> thing
              </p>
              <div className="mt-1">
                <FocusInput initial={note?.focus ?? ""} />
              </div>
              <p className="mt-3 max-w-xl text-sm opacity-70">
                {todayStat.done} of {todayStat.total} tasks done today.{" "}
                {prioTotal - prioDone > 0 ? `${prioTotal - prioDone} of your top 3 still open.` : prioTotal ? "Top 3 finished." : "No top 3 picked yet."}
              </p>
              <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
                <HeroStat label="Top 3 done" value={`${prioDone}/3`} />
                <HeroStat label="Day streak" value={`${streak}`} />
                <HeroStat label="Habits" value={`${habitsDone}/${dailyHabits.length}`} />
              </dl>
              <div className="mt-6 flex flex-wrap gap-2">
                <a href="#tasks" className="inline-flex items-center gap-1.5 rounded-full bg-on-ink px-4 py-2 text-sm font-medium text-ink">
                  View tasks <ArrowRight size={15} />
                </a>
                <Link href="/habits" className="inline-flex items-center gap-1.5 rounded-full border border-on-ink/25 px-4 py-2 text-sm font-medium hover:bg-on-ink/10">
                  <Flame size={15} /> Habits
                </Link>
              </div>
            </div>
            <div className="shrink-0 self-center max-sm:hidden">
              <Ring percent={todayStat.completion} color="var(--on-ink)" track="color-mix(in srgb, var(--on-ink) 18%, transparent)" size={168} stroke={10}>
                <div className="text-center">
                  <div className="figure text-4xl">{todayStat.completion}%</div>
                  <div className="text-xs font-normal opacity-70">of today done</div>
                </div>
              </Ring>
            </div>
          </div>
        </section>

        {/* Date card with week strip and agenda */}
        <section className="glass card-shadow rounded-3xl p-5 xl:col-span-4 uw:col-span-3 uw:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="figure text-5xl leading-none text-accent">{String(d).padStart(2, "0")}</span>
              <div className="leading-tight">
                <div className="font-semibold">{weekdayLabel}</div>
                <div className="text-xs text-muted">{monthLabel}</div>
              </div>
            </div>
            <span className="grid size-9 place-items-center rounded-full bg-card-hover text-muted">
              <CalendarDays size={16} />
            </span>
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-1 rounded-2xl bg-card-hover p-1.5 text-center">
            {week.map((day) => {
              const isToday = day === today;
              const dt = new Date(`${day}T12:00:00Z`);
              return (
                <li key={day} className={`rounded-xl py-1.5 ${isToday ? "bg-brand card-shadow" : day < today ? "opacity-50" : ""}`}>
                  <div className="text-[10px] font-medium uppercase opacity-70">{["S", "M", "T", "W", "T", "F", "S"][dt.getUTCDay()]}</div>
                  <div className="text-sm font-semibold tabular-nums">{dt.getUTCDate()}</div>
                </li>
              );
            })}
          </ol>
          <div className="mt-4">
            <Suspense fallback={<p className="text-sm text-muted">Loading calendar…</p>}>
              <Agenda today={today} />
            </Suspense>
          </div>
        </section>

        {/* Four numbers */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:col-span-12 xl:grid-cols-4 uw:col-span-4 uw:grid-cols-2 uw:gap-8">
          <StatCard
            icon={<CircleCheck size={16} />}
            title="Completed today"
            value={`${todayStat.completion}%`}
            note={`${todayStat.done} of ${todayStat.total} tasks · 6-day avg ${avgCompletion}%`}
            trend={todayStat.completion >= avgCompletion ? "up" : "down"}
            chart={{ kind: "area", color: "var(--c1)", unit: "%", max: 100, points: history.map((d) => ({ label: d.label, value: d.completion })) }}
          />
          <StatCard
            icon={<ListChecks size={16} />}
            title="Done this week"
            value={String(weekDone)}
            note="Tasks finished in the last 7 days"
            highlight
            chart={{ kind: "bar", color: "var(--c2)", unit: " tasks", points: history.map((d) => ({ label: d.label, value: d.done })) }}
          />
          <StatCard
            icon={<Star size={16} />}
            title="Top 3 hit rate"
            value={`${prioDone}/${Math.max(prioTotal, 3)}`}
            note="Priorities finished per day"
            chart={{ kind: "area", color: "var(--c3)", unit: " of 3", max: 3, points: history.map((d) => ({ label: d.label, value: d.priorityDone })) }}
          />
          <section className="glass card-shadow flex flex-col rounded-3xl p-5 uw:p-6">
            <div className="flex items-start justify-between gap-2">
              <span className="grid size-9 place-items-center rounded-full bg-card-hover text-lg">{weather ? weather.icon : "–"}</span>
              {weather && <span className="rounded-full bg-card-hover px-2.5 py-0.5 text-xs font-medium">{weather.rainChance}% rain</span>}
            </div>
            <div className="mt-auto pt-6">
              <div className="figure text-4xl leading-none">{weather ? `${weather.temp}°` : "–"}</div>
              <div className="mt-2 text-sm font-semibold">{WEATHER_PLACE}</div>
              <p className="mt-0.5 text-xs text-muted">
                {weather
                  ? `${weather.label} · ${weather.min}° / ${weather.max}° · wind ${weather.wind} km/h · sun ${weather.sunrise}–${weather.sunset}`
                  : "No weather data. The forecast service could not be reached."}
              </p>
            </div>
          </section>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 uw:gap-8">
        {/* Tasks */}
        <div id="tasks" className="scroll-mt-6 space-y-6 xl:col-span-8 uw:col-span-6">
          {oldTasks.length > 0 && (
            <CarryOver tasks={oldTasks.map((t) => ({ id: t.id, title: t.title, day: formatDay(t.day) }))} />
          )}
          <TaskBoard
            tasks={tasks.map((t) => ({
              id: t.id,
              title: t.title,
              done: t.done,
              isPriority: t.isPriority,
              timesCarried: t.timesCarried,
              keyResult: t.keyResult?.title ?? null,
            }))}
          />
        </div>

        {/* Habits */}
        <div className="xl:col-span-4 uw:col-span-3">
          <Card
            title={<><Flame size={16} /> Habits today</>}
            subtitle={`${habitsDone} of ${dailyHabits.length} daily habits done`}
            action={<Link href="/habits" className={`${pillSecondary} px-3 py-1 text-xs`}>All habits</Link>}
          >
            <HabitChecklist
              compact
              habits={habits.map((h) => ({
                id: h.id,
                name: h.name,
                frequency: h.frequency,
                targetPerWeek: h.targetPerWeek,
                doneToday: h.doneToday,
                weekCount: h.weekCount,
                streak: h.streak,
                last7: h.last7,
              }))}
            />
          </Card>
        </div>

        {/* Brief and quote */}
        <div className="space-y-6 xl:col-span-12 xl:grid xl:grid-cols-2 xl:gap-6 xl:space-y-0 uw:col-span-3 uw:block uw:space-y-8">
          <Card title={<><Sparkles size={16} /> Morning brief</>} subtitle="Written by Claude once a day">
            <Suspense fallback={<p className="text-sm text-muted">Writing your morning brief…</p>}>
              <MorningBrief today={today} />
            </Suspense>
          </Card>
          <figure className="glass card-shadow rounded-3xl p-6">
            <Quote size={18} className="text-accent" />
            <blockquote className="mt-3 text-xl leading-snug">
              <span className="accent-serif text-2xl">“{quote.text}”</span>
            </blockquote>
            <figcaption className="mt-3 text-sm text-muted">{quote.author}</figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-l border-on-ink/20 pl-3 first:border-0 first:pl-0">
      <dd className="figure text-2xl leading-none">{value}</dd>
      <dt className="mt-1 text-xs opacity-60">{label}</dt>
    </div>
  );
}
