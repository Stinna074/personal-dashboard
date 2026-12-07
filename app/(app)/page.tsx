import { db } from "@/lib/db";
import { dayOfYear, formatDay, greeting, todayKey } from "@/lib/dates";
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
import { CalendarDays, Flame, Quote, Sparkles } from "lucide-react";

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
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            {greeting()}, {name}
          </h1>
          <p className="mt-1 text-muted">Here is your day at a glance.</p>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Main column */}
        <div className="space-y-6 xl:col-span-9">
          <div className="grid gap-6 md:grid-cols-3">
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

          <Card>
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1">
                <div className="mb-1 text-sm text-muted">One focus for today</div>
                <FocusInput initial={note?.focus ?? ""} />
              </div>
              <div className="flex flex-wrap gap-5 lg:border-l lg:border-line lg:pl-6">
                <MiniStat label="Top 3 done" value={`${prioDone}/3`}>
                  <Ring percent={(prioDone / 3) * 100} color="var(--c1)" />
                </MiniStat>
                <MiniStat label="Day progress" value={`${todayStat.completion}%`}>
                  <Ring percent={todayStat.completion} color="var(--c2)" />
                </MiniStat>
                <MiniStat label="Day streak" value={`${streak} ${streak === 1 ? "day" : "days"}`}>
                  <Ring percent={(Math.min(streak, 7) / 7) * 100} color="var(--c3)" />
                </MiniStat>
              </div>
            </div>
          </Card>

          {reviewDue && (
            <Link href="/review" className="card-shadow flex items-center justify-between gap-4 rounded-2xl border border-accent/40 bg-accent-soft/60 p-5 hover:bg-accent-soft">
              <div>
                <div className="font-semibold">Time for your weekly review</div>
                <div className="text-sm text-muted">Look back at week {isoWeekNumber(reviewWeek)}, answer 3 questions, and pick one thing to change.</div>
              </div>
              <span className="bg-brand shrink-0 rounded-xl px-4 py-2 text-sm font-medium">Open review</span>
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

        {/* Side column */}
        <div className="space-y-6 xl:col-span-3">
          <section className="bg-brand card-shadow relative overflow-hidden rounded-2xl p-5">
            <div className="absolute -right-10 -top-10 size-40 rounded-full bg-white/10" />
            <div className="absolute -bottom-12 -left-6 size-32 rounded-full bg-white/5" />
            <div className="relative">
              <div className="text-sm font-medium text-white/80">Weather · {WEATHER_PLACE}</div>
              {weather ? (
                <>
                  <div className="mt-3 flex items-center gap-4">
                    <span className="text-6xl drop-shadow" aria-hidden>
                      {weather.icon}
                    </span>
                    <div>
                      <div className="text-5xl font-bold">{weather.temp}°</div>
                      <div className="text-sm text-white/80">{weather.label}</div>
                    </div>
                  </div>
                  <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                    <WeatherItem label="Min / max" value={`${weather.min}° / ${weather.max}°`} />
                    <WeatherItem label="Feels like" value={`${weather.feelsLike}°`} />
                    <WeatherItem label="Rain chance" value={`${weather.rainChance}%`} />
                    <WeatherItem label="Wind" value={`${weather.wind} km/h`} />
                    <WeatherItem label="Sunrise" value={weather.sunrise} />
                    <WeatherItem label="Sunset" value={weather.sunset} />
                  </dl>
                </>
              ) : (
                <p className="mt-3 text-sm text-white/85">Weather is not available right now. Check your internet connection.</p>
              )}
            </div>
          </section>

          <Card
            title={<span className="flex items-center gap-2"><Flame size={16} className="text-accent" /> Habits today</span>}
            action={<Link href="/habits" className="text-sm text-muted hover:text-fg">{habitsDone}/{dailyHabits.length} →</Link>}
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

          <Card title={<span className="flex items-center gap-2"><Quote size={16} className="text-accent" /> Daily Stoic</span>}>
            <blockquote className="text-lg leading-relaxed">“{quote.text}”</blockquote>
            <p className="mt-3 text-sm text-muted">— {quote.author}</p>
          </Card>

          <Card title={<span className="flex items-center gap-2"><CalendarDays size={16} className="text-accent" /> Agenda</span>}>
            <Suspense fallback={<p className="text-sm text-muted">Loading calendar…</p>}>
              <Agenda today={today} />
            </Suspense>
          </Card>

          <Card title={<span className="flex items-center gap-2"><Sparkles size={16} className="text-accent" /> Morning brief</span>}>
            <Suspense fallback={<p className="text-sm text-muted">Writing your morning brief…</p>}>
              <MorningBrief today={today} />
            </Suspense>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {children}
      <div className="leading-tight">
        <div className="text-lg font-semibold tabular-nums">{value}</div>
        <div className="text-xs text-muted">{label}</div>
      </div>
    </div>
  );
}

function WeatherItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/10 px-3 py-2">
      <dt className="text-xs text-white/70">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
