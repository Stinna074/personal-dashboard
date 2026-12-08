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
import { Ring } from "@/components/charts/ring";
import { ArrowRight, CalendarCheck, CalendarDays, ChartCandlestick, ChartPie, Flame, Footprints, Moon, Quote, Sparkles, Users, Wallet } from "lucide-react";
import { getHealth, hoursMinutes } from "@/lib/health/stats";
import { compact, getSocialStats } from "@/lib/social/stats";
import { getPortfolio } from "@/lib/portfolio/portfolio";
import { formatMoney } from "@/lib/format";
import { reviewAnswered } from "@/lib/review-types";
import { hasDemoData } from "@/lib/demo";
import { ensureRecurringTasks } from "@/lib/recurring";
import { activeReminders } from "@/lib/reminders";
import { currentLimitWarnings } from "@/lib/stats/trading";
import { ReminderStrip } from "@/components/today/reminder-strip";
import { LimitWarningBar } from "@/components/trading/limit-warning";
import { QuickAddButton } from "@/components/shell/quick-add-button";

export default async function TodayPage() {
  const today = todayKey();
  const reviewWeek = defaultReviewWeek(today);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const month = today.slice(0, 7);
  await ensureRecurringTasks(today);
  const [note, tasks, oldTasks, weather, history, streak, habits, savedReview, health, tiktok, linkedin, holdingCount, monthTx, monthTrades] = await Promise.all([
    db.dailyNote.findUnique({ where: { day: today } }),
    db.task.findMany({ where: { day: today }, orderBy: { sortOrder: "asc" }, include: { keyResult: { select: { title: true } }, recurring: { select: { rule: true } } } }),
    db.task.findMany({ where: { day: { lt: today }, done: false, recurringId: null }, orderBy: [{ day: "asc" }, { sortOrder: "asc" }] }),
    getWeather(),
    taskHistory(today, 7),
    doneStreak(today),
    getHabits(today),
    db.weeklyReview.findUnique({ where: { weekStart: reviewWeek }, select: { answers: true } }),
    getHealth(today, 7),
    getSocialStats("tiktok", today, 28),
    getSocialStats("linkedin", today, 28),
    db.holding.count(),
    db.transaction.findMany({ where: { day: { startsWith: month } }, include: { category: { select: { kind: true } } } }),
    db.trade.findMany({ where: { day: { startsWith: month } }, select: { pnl: true } }),
  ]);
  const portfolio = holdingCount ? await getPortfolio() : null;
  const [demoLeft, reminders, limitWarnings] = await Promise.all([hasDemoData(), activeReminders(), currentLimitWarnings(today)]);
  const income = monthTx.filter((t) => t.category.kind === "income").reduce((sum, t) => sum + t.amount, 0);
  const spent = monthTx.filter((t) => t.category.kind !== "income").reduce((sum, t) => sum + t.amount, 0);
  const tradingPnl = monthTrades.reduce((sum, t) => sum + t.pnl, 0);
  const reviewDue = !reviewAnswered(savedReview?.answers) && (weekday === 0 || weekday === 1); // Sunday, or Monday if you missed it
  const dailyHabits = habits.filter((h) => h.frequency === "daily");
  const habitsDone = dailyHabits.filter((h) => h.doneToday).length;
  const quote = quoteForDay(dayOfYear(today));
  const name = process.env.USER_NAME ?? "Stijn";

  const todayStat = history.at(-1)!;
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

      {demoLeft && (
        <div className="glass card-shadow flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 text-sm">
          <span>
            <span className="font-semibold">Example data is still mixed in</span>
            <span className="text-muted"> · it changes your real numbers, like win rate and savings rate.</span>
          </span>
          <Link href="/demo-data" className={`${pillSecondary} px-3 py-1 text-xs`}>
            Review and remove
          </Link>
        </div>
      )}

      <LimitWarningBar warnings={limitWarnings} link />
      <ReminderStrip reminders={reminders} />

      {/* One grid. Phone order: focus, tiles, tasks, calendar, habits, brief. From xl the order is the visual layout. */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 uw:gap-8">
        {/* Focus card */}
        <section className="bg-brand card-shadow relative order-1 overflow-hidden rounded-3xl p-6 md:p-8 xl:order-none xl:col-span-8 uw:col-span-5">
          <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-gradient-to-br from-[#a8441e]/45 to-transparent blur-2xl dark:from-[#c9a27e]/50" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-gradient-to-tr from-[#c9a27e]/25 to-transparent blur-3xl" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-2 rounded-full bg-on-ink/12 px-3 py-1 text-xs font-medium">
                <span className="size-1.5 rounded-full bg-[#e8875a]" /> Week {isoWeekNumber(today)} · {streak}-day streak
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
        <section className="glass card-shadow order-4 rounded-3xl p-5 xl:order-none xl:col-span-4 uw:col-span-3 uw:p-6">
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

        {/* At a glance: one number from every part of the dashboard */}
        {/* Tasks and habits have their own cards below, so they are not repeated here. */}
        <div className="order-2 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:order-none xl:col-span-12 xl:grid-cols-4 2xl:grid-cols-8 uw:col-span-4 uw:grid-cols-2 uw:gap-4 uwx:grid-cols-4">
          <Tile
            href="/habits"
            icon={<Footprints size={15} />}
            label="Steps"
            value={health.latest.steps?.day === today ? Math.round(health.latest.steps.value).toLocaleString("nl-NL") : "–"}
            sub={health.avg7.steps ? `avg ${Math.round(health.avg7.steps).toLocaleString("nl-NL")}` : "Link Apple Health"}
          />
          <Tile
            href="/habits"
            icon={<Moon size={15} />}
            label="Sleep"
            value={health.latest.sleep_total ? hoursMinutes(health.latest.sleep_total.value) : note?.sleepHours ? hoursMinutes(note.sleepHours) : "–"}
            sub={health.latest.resting_hr ? `rest HR ${Math.round(health.latest.resting_hr.value)} bpm` : "last night"}
          />
          <Tile
            href="/portfolio"
            icon={<ChartPie size={15} />}
            label="Portfolio"
            value={portfolio ? eurShort(portfolio.valueEur) : "–"}
            sub={portfolio ? `${portfolio.dayGainPct >= 0 ? "+" : ""}${portfolio.dayGainPct.toFixed(2).replace(".", ",")}% today` : "Add your stocks"}
            tone={portfolio ? (portfolio.dayGainPct >= 0 ? "good" : "bad") : undefined}
          />
          <Tile
            href="/money"
            icon={<Wallet size={15} />}
            label="Left this month"
            value={eurShort(income - spent)}
            sub={`${eurShort(spent)} spent`}
            tone={income - spent >= 0 ? undefined : "bad"}
          />
          <Tile
            href="/social"
            icon={<Users size={15} />}
            label="TikTok"
            value={compact(tiktok.followers)}
            sub={tiktok.hasData ? `${compact(tiktok.views)} views · 28d` : "Import analytics"}
          />
          <Tile
            href="/social"
            icon={<Users size={15} />}
            label="LinkedIn"
            value={compact(linkedin.followers)}
            sub={linkedin.hasData ? `${compact(linkedin.views)} impressions · 28d` : "Import analytics"}
          />
          <Tile
            href="/trading"
            icon={<ChartCandlestick size={15} />}
            label="Trading, month"
            value={monthTrades.length ? formatMoney(tradingPnl, "USD", { sign: true, decimals: 0 }) : "–"}
            sub={`${monthTrades.length} trades`}
            tone={monthTrades.length ? (tradingPnl >= 0 ? "good" : "bad") : undefined}
          />
          <Tile
            href="/"
            icon={<span className="text-sm leading-none">{weather?.icon ?? "☁"}</span>}
            label={WEATHER_PLACE}
            value={weather ? `${weather.temp}°` : "–"}
            sub={weather ? `${weather.min}° / ${weather.max}° · ${weather.rainChance}% rain` : "No forecast"}
          />
        </div>

        {/* Tasks */}
        <div id="tasks" className="order-3 scroll-mt-6 space-y-6 xl:order-none xl:col-span-8 uw:col-span-6">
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
              repeats: !!t.recurring,
            }))}
          />
        </div>

        {/* Habits */}
        <div className="order-5 xl:order-none xl:col-span-4 uw:col-span-3">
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
        <div className="order-6 space-y-6 xl:order-none xl:col-span-12 xl:grid xl:grid-cols-2 xl:gap-6 xl:space-y-0 uw:col-span-3 uw:block uw:space-y-8">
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

function Tile({ href, icon, label, value, sub, tone }: { href: string; icon: React.ReactNode; label: string; value: string; sub: string; tone?: "good" | "bad" }) {
  return (
    <Link href={href} className="glass card-shadow block rounded-2xl p-4 transition-colors hover:bg-card-hover">
      <div className="flex items-center gap-2 text-xs font-medium text-muted">
        <span className="grid size-6 place-items-center rounded-full bg-card-hover text-fg">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="figure mt-2 truncate text-2xl leading-tight">{value}</div>
      <div className={`truncate text-xs ${tone === "good" ? "text-good" : tone === "bad" ? "text-danger" : "text-muted"}`}>{sub}</div>
    </Link>
  );
}

function eurShort(v: number) {
  return formatMoney(v, "EUR", { decimals: 0 });
}
