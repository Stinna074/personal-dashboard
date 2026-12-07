import { db } from "@/lib/db";
import { dayOfYear, formatDay, formatDayLong, greeting, todayKey } from "@/lib/dates";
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
import { Card } from "@/components/ui";
import { FocusInput } from "@/components/today/focus-input";
import { TaskBoard } from "@/components/today/task-board";
import { CarryOver } from "@/components/today/carry-over";
import { StatCard } from "@/components/stat-card";
import { Ring } from "@/components/charts/ring";
import { CalendarDays, Flame, Sparkles } from "lucide-react";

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

  return (
    // Ultrawide (uw): five columns side by side, read left to right like a broadsheet.
    // Below that: a 12-column grid that stacks into rows.
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 uw:grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,2.1fr)_minmax(0,1fr)_minmax(0,1fr)] uw:gap-8">
      {/* 1. Masthead: date, greeting, focus, weather, quote */}
      <div className="grid min-w-0 grid-cols-1 gap-6 xl:col-span-12 xl:grid-cols-3 uw:col-span-1 uw:flex uw:flex-col">
        <header className="flex flex-col">
          <div className="label-caps text-muted">
            {formatDayLong(today)} · Week {isoWeekNumber(today)}
          </div>
          <h1 className="mt-3 text-5xl leading-[0.95] uw:text-6xl">
            {greeting()},<br />
            <span className="italic">{name}</span>
          </h1>
          <div className="mt-6 border-t-2 border-fg pt-4">
            <div className="label-caps mb-2 text-muted">Today&apos;s focus</div>
            <FocusInput initial={note?.focus ?? ""} />
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3 border-y border-line py-4">
            <MiniStat label="Top 3" value={`${prioDone}/3`}>
              <Ring percent={(prioDone / 3) * 100} color="var(--c1)" size={40} />
            </MiniStat>
            <MiniStat label="Day" value={`${todayStat.completion}%`}>
              <Ring percent={todayStat.completion} color="var(--c2)" size={40} />
            </MiniStat>
            <MiniStat label="Streak" value={`${streak}d`}>
              <Ring percent={(Math.min(streak, 7) / 7) * 100} color="var(--c3)" size={40} />
            </MiniStat>
          </div>
        </header>

        <section className="bg-brand rounded-xl p-5 uw:p-6">
          <div className="label-caps opacity-70">Weather · {WEATHER_PLACE}</div>
          {weather ? (
            <>
              <div className="mt-3 flex items-center gap-4">
                <span className="text-5xl" aria-hidden>
                  {weather.icon}
                </span>
                <div>
                  <div className="figure text-6xl leading-none">{weather.temp}°</div>
                  <div className="mt-1 text-sm opacity-80">{weather.label}</div>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-3 gap-x-3 gap-y-3 border-t border-on-ink/20 pt-4 text-sm">
                <WeatherItem label="Min / max" value={`${weather.min}° / ${weather.max}°`} />
                <WeatherItem label="Feels like" value={`${weather.feelsLike}°`} />
                <WeatherItem label="Rain" value={`${weather.rainChance}%`} />
                <WeatherItem label="Wind" value={`${weather.wind} km/h`} />
                <WeatherItem label="Sunrise" value={weather.sunrise} />
                <WeatherItem label="Sunset" value={weather.sunset} />
              </dl>
            </>
          ) : (
            <p className="mt-3 text-sm opacity-85">No weather data. The forecast service could not be reached.</p>
          )}
        </section>

        <figure className="flex flex-col justify-center border-l-2 border-accent pl-5">
          <blockquote className="font-serif text-2xl italic leading-snug">“{quote.text}”</blockquote>
          <figcaption className="label-caps mt-3 text-muted">{quote.author}</figcaption>
        </figure>
      </div>

      {/* 2. Numbers */}
      <div className="grid gap-6 md:grid-cols-3 xl:col-span-12 uw:col-span-1 uw:flex uw:flex-col">
        <StatCard
          title="Completed today"
          value={`${todayStat.completion}%`}
          note={`${todayStat.done} of ${todayStat.total} tasks · 6-day avg ${avgCompletion}%`}
          trend={todayStat.completion >= avgCompletion ? "up" : "down"}
          chart={{ kind: "area", color: "var(--c1)", unit: "%", max: 100, points: history.map((d) => ({ label: d.label, value: d.completion })) }}
        />
        <StatCard
          title="Done this week"
          value={String(weekDone)}
          note="Tasks finished in the last 7 days"
          chart={{ kind: "bar", color: "var(--c2)", unit: " tasks", points: history.map((d) => ({ label: d.label, value: d.done })) }}
        />
        <StatCard
          title="Top 3 hit rate"
          value={`${prioDone}/${Math.max(prioTotal, 3)}`}
          note="Priorities finished per day"
          chart={{ kind: "area", color: "var(--c3)", unit: " of 3", max: 3, points: history.map((d) => ({ label: d.label, value: d.priorityDone })) }}
        />
      </div>

      {/* 3. Tasks */}
      <div className="space-y-6 xl:col-span-8 xl:row-span-2 uw:col-span-1 uw:row-span-1">
        {reviewDue && (
          <Link href="/review" className="flex items-center justify-between gap-4 rounded-xl border border-accent bg-accent-soft p-5 hover:bg-card-hover">
            <div>
              <div className="font-serif text-xl">Weekly review for week {isoWeekNumber(reviewWeek)}</div>
              <div className="text-sm text-muted">3 questions and one change for next week.</div>
            </div>
            <span className="bg-brand shrink-0 rounded-lg px-4 py-2 text-sm font-medium">Open review</span>
          </Link>
        )}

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

      {/* 4. Habits */}
      <div className="xl:col-span-4 uw:col-span-1">
        <Card
          title={<><Flame size={14} /> Habits today</>}
          action={<Link href="/habits" className="label-caps text-muted hover:text-fg">{habitsDone}/{dailyHabits.length} →</Link>}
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

      {/* 5. Agenda and brief */}
      <div className="space-y-6 xl:col-span-4 uw:col-span-1">
        <Card title={<><CalendarDays size={14} /> Agenda</>}>
          <Suspense fallback={<p className="text-sm text-muted">Loading calendar…</p>}>
            <Agenda today={today} />
          </Suspense>
        </Card>

        <Card title={<><Sparkles size={14} /> Morning brief</>}>
          <Suspense fallback={<p className="text-sm text-muted">Writing your morning brief…</p>}>
            <MorningBrief today={today} />
          </Suspense>
        </Card>
      </div>
    </div>
  );
}

function MiniStat({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      {children}
      <div className="leading-tight">
        <div className="figure text-xl">{value}</div>
        <div className="label-caps text-muted">{label}</div>
      </div>
    </div>
  );
}

function WeatherItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label-caps opacity-60">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums">{value}</dd>
    </div>
  );
}
