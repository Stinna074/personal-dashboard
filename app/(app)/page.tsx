import { db } from "@/lib/db";
import { addDays, dayOfYear, formatDay, formatDayLong, greeting, todayKey } from "@/lib/dates";
import { getWeather, weatherPlace } from "@/lib/weather";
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
import { ArrowRight, CalendarCheck, CalendarDays, ChartCandlestick, Cloud, ChartPie, Flame, Footprints, HandHeart, Landmark, Moon, Pin, Quote, Sparkles, Users, Wallet } from "lucide-react";
import { getHealth, hoursMinutes } from "@/lib/health/stats";
import { compact, getSocialStats } from "@/lib/social/stats";
import { getPortfolio } from "@/lib/portfolio/portfolio";
import { formatMoney } from "@/lib/format";
import { reviewAnswered } from "@/lib/review-types";
import { hasDemoData } from "@/lib/demo";
import { ensureRecurringTasks } from "@/lib/recurring";
import { ensureFixedCosts } from "@/lib/money/fixed";
import { activeReminders } from "@/lib/reminders";
import { currentLimitWarnings } from "@/lib/stats/trading";
import { ReminderStrip } from "@/components/today/reminder-strip";
import { LimitWarningBar } from "@/components/trading/limit-warning";
import { QuickAddButton } from "@/components/shell/quick-add-button";
import { cfg } from "@/lib/config";
import { modulesOn } from "@/lib/modules";
import { focusMinutesByDay, minutesLabel } from "@/lib/focus";
import { getNetWorth, saveNetWorthSnapshot } from "@/lib/net-worth";
import { contactOverdue, inDaysLabel, nextBirthday } from "@/lib/people";
import { adminStatus } from "@/lib/life-admin";
import { CheckIn } from "@/components/today/check-in";
import { Shutdown } from "@/components/today/shutdown";
import { FocusStart } from "@/components/today/focus-start";
import { PinnedNotes } from "@/components/today/pinned-notes";
import { ContactedButton } from "@/components/people/people-board";
import { AdminRow } from "@/components/life-admin/admin-board";

export default async function TodayPage() {
  const today = todayKey();
  const reviewWeek = defaultReviewWeek(today);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const month = today.slice(0, 7);
  await Promise.all([ensureRecurringTasks(today), ensureFixedCosts(today)]);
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
  const on = await modulesOn();
  const tomorrowDay = addDays(today, 1);
  const portfolio = holdingCount && (on("portfolio") || on("money")) ? await getPortfolio() : null;
  const [demoLeft, reminders, limitWarnings, people, adminItems, pinnedNotes, tomorrowTasks, focusMap, netWorth] = await Promise.all([
    hasDemoData(),
    activeReminders(),
    on("trading") ? currentLimitWarnings(today) : Promise.resolve([]),
    on("people") ? db.person.findMany() : Promise.resolve([]),
    on("admin") ? db.adminItem.findMany({ where: { doneAt: null }, orderBy: { dueDay: "asc" } }) : Promise.resolve([]),
    on("notes") ? db.note.findMany({ where: { pinned: true }, orderBy: { updatedAt: "desc" }, take: 3, include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } } }) : Promise.resolve([]),
    db.task.findMany({ where: { day: tomorrowDay }, orderBy: { sortOrder: "asc" }, select: { id: true, title: true, isPriority: true } }),
    focusMinutesByDay(today, today),
    on("money") ? getNetWorth({ portfolioValue: portfolio?.valueEur ?? null }) : Promise.resolve(null),
  ]);
  if (netWorth) await saveNetWorthSnapshot(netWorth);
  const focusToday = focusMap.get(today) ?? 0;
  const birthdays = people
    .map((p) => ({ p, b: nextBirthday(p, today) }))
    .filter((x) => x.b && x.b.inDays <= 7)
    .sort((a, b) => a.b!.inDays - b.b!.inDays);
  // Someone with a birthday this week is already on the list, so they are not repeated under "get in touch".
  const birthdayIds = new Set(birthdays.map((x) => x.p.id));
  const reachOut = people
    .filter((p) => !birthdayIds.has(p.id) && contactOverdue(p, today) !== null)
    .sort((a, b) => (contactOverdue(b, today) ?? 0) - (contactOverdue(a, today) ?? 0));
  const adminDue = adminItems.filter((a) => ["overdue", "soon"].includes(adminStatus(a, today)));
  const comingUp = birthdays.length + reachOut.length + adminDue.length;
  const showShutdown = reminders.some((r) => r.id === "shutdown");
  const stripReminders = reminders.filter((r) => r.id !== "shutdown" && r.id !== "dates");
  const income = monthTx.filter((t) => t.category.kind === "income").reduce((sum, t) => sum + t.amount, 0);
  const spent = monthTx.filter((t) => t.category.kind !== "income").reduce((sum, t) => sum + t.amount, 0);
  const tradingPnl = monthTrades.reduce((sum, t) => sum + t.pnl, 0);
  const reviewDue = !reviewAnswered(savedReview?.answers) && (weekday === 0 || weekday === 1); // Sunday, or Monday if you missed it
  const dailyHabits = habits.filter((h) => h.frequency === "daily");
  const habitsDone = dailyHabits.filter((h) => h.doneToday).length;
  const quote = quoteForDay(dayOfYear(today));
  const name = cfg("USER_NAME") ?? "";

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

  const tiles: TileProps[] = [
    ...(on("health")
      ? [
          {
            href: "/habits",
            icon: <Footprints size={15} />,
            label: "Steps",
            value: health.latest.steps?.day === today ? Math.round(health.latest.steps.value).toLocaleString("nl-NL") : "–",
            sub: health.avg7.steps ? `avg ${Math.round(health.avg7.steps).toLocaleString("nl-NL")}` : "Link Apple Health",
          },
          {
            href: "/habits",
            icon: <Moon size={15} />,
            label: "Sleep",
            value: health.latest.sleep_total ? hoursMinutes(health.latest.sleep_total.value) : note?.sleepHours ? hoursMinutes(note.sleepHours) : "–",
            sub: health.latest.resting_hr ? `rest HR ${Math.round(health.latest.resting_hr.value)} bpm` : "last night",
          },
        ]
      : []),
    ...(on("money") && netWorth
      ? [
          {
            href: "/money#net-worth",
            icon: <Landmark size={15} />,
            label: "Net worth",
            value: netWorth.parts.length ? eurShort(netWorth.total) : "–",
            sub: netWorth.parts.length ? `${eurShort(netWorth.debts)} owed` : "Add what you own",
          },
        ]
      : []),
    ...(on("portfolio")
      ? [
          {
            href: "/portfolio",
            icon: <ChartPie size={15} />,
            label: "Portfolio",
            value: portfolio ? eurShort(portfolio.valueEur) : "–",
            sub: portfolio ? `${portfolio.dayGainPct >= 0 ? "+" : ""}${portfolio.dayGainPct.toFixed(2).replace(".", ",")}% today` : "Add your stocks",
            tone: portfolio ? (portfolio.dayGainPct >= 0 ? ("good" as const) : ("bad" as const)) : undefined,
          },
        ]
      : []),
    ...(on("money")
      ? [{ href: "/money", icon: <Wallet size={15} />, label: "Left this month", value: eurShort(income - spent), sub: `${eurShort(spent)} spent`, tone: income - spent >= 0 ? undefined : ("bad" as const) }]
      : []),
    ...(on("social")
      ? [
          { href: "/social", icon: <Users size={15} />, label: "TikTok", value: compact(tiktok.followers), sub: tiktok.hasData ? `${compact(tiktok.views)} views in 28 days` : "Import analytics" },
          { href: "/social", icon: <Users size={15} />, label: "LinkedIn", value: compact(linkedin.followers), sub: linkedin.hasData ? `${compact(linkedin.views)} impressions in 28 days` : "Import analytics" },
        ]
      : []),
    ...(on("trading")
      ? [
          {
            href: "/trading",
            icon: <ChartCandlestick size={15} />,
            label: "Trading, month",
            value: monthTrades.length ? formatMoney(tradingPnl, "USD", { sign: true, decimals: 0 }) : "–",
            sub: `${monthTrades.length} trades`,
            tone: monthTrades.length ? (tradingPnl >= 0 ? ("good" as const) : ("bad" as const)) : undefined,
          },
        ]
      : []),
    {
      href: "/settings#connections",
      icon: <Cloud size={15} />,
      label: weatherPlace() || "Weather",
      value: weather ? `${weather.temp}°` : "–",
      sub: weather ? `${weather.label}, ${weather.min}° to ${weather.max}°, ${weather.rainChance}% rain` : weatherPlace() ? "No forecast right now" : "Set your place in Settings",
    },
  ];

  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader
        title={name ? `${greeting()}, ${name}` : greeting()}
        subtitle={`${formatDayLong(today)}, week ${isoWeekNumber(today)}. ${attention === 0 ? "Nothing needs your attention." : `${attention} ${attention === 1 ? "thing needs" : "things need"} your attention.`}`}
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
            <span className="text-muted">. It changes your real numbers, like win rate and savings rate.</span>
          </span>
          <Link href="/demo-data" className={`${pillSecondary} px-3 py-1 text-xs`}>
            Review and remove
          </Link>
        </div>
      )}

      <LimitWarningBar warnings={limitWarnings} link />
      <ReminderStrip reminders={stripReminders} />
      {showShutdown && (
        <Shutdown
          doneCount={tasks.filter((t) => t.done).length}
          open={tasks.filter((t) => !t.done && !t.recurring).map((t) => ({ id: t.id, title: t.title }))}
          repeatingOpen={tasks.filter((t) => !t.done && t.recurring).length}
          tomorrow={tomorrowTasks}
        />
      )}

      {/* One grid. Phone order: focus, tiles, tasks, calendar, habits, brief. From xl the order is the visual layout. */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 uw:gap-8">
        {/* Focus card: the one thing for today, the signature of the screen */}
        <section className="bg-brand card-shadow relative order-1 overflow-hidden rounded-3xl p-6 md:p-8 xl:order-none xl:col-span-8 uw:col-span-5">
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium opacity-75">Today&apos;s one thing</p>
              <div className="mt-2">
                <FocusInput initial={note?.focus ?? ""} />
              </div>
              <dl className="mt-6 grid max-w-2xl grid-cols-2 gap-4 border-t border-on-ink/20 pt-4 text-sm sm:grid-cols-4">
                <div>
                  <dt className="opacity-75">Tasks done</dt>
                  <dd className="figure mt-0.5 text-xl">
                    {todayStat.done} of {todayStat.total}
                  </dd>
                </div>
                <div>
                  <dt className="opacity-75">Top 3</dt>
                  <dd className="mt-0.5 text-base font-medium leading-7">
                    {prioTotal - prioDone > 0 ? `${prioTotal - prioDone} still open` : prioTotal ? "Finished" : "Not picked yet"}
                  </dd>
                </div>
                <div>
                  <dt className="opacity-75">Streak</dt>
                  <dd className="figure mt-0.5 text-xl">
                    {streak} {streak === 1 ? "day" : "days"}
                  </dd>
                </div>
                <div>
                  <dt className="opacity-75">Focus today</dt>
                  <dd className="figure mt-0.5 text-xl">{focusToday ? minutesLabel(focusToday) : "–"}</dd>
                </div>
              </dl>
              <div className="mt-6 flex flex-wrap gap-2">
                <a href="#tasks" className="inline-flex items-center gap-1.5 rounded-full bg-on-ink px-4 py-2 text-sm font-medium text-ink transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-ink">
                  View tasks <ArrowRight size={15} />
                </a>
                <FocusStart title={note?.focus ?? ""} />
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
              <span className="display text-5xl leading-none text-accent">{String(d).padStart(2, "0")}</span>
              <div className="leading-tight">
                <div className="display text-lg">{weekdayLabel}</div>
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
                  <div className="text-xs opacity-75">{["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][dt.getUTCDay()]}</div>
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

        {/* At a glance: one number from every part of the dashboard that is turned on */}
        {/* Tasks and habits have their own cards below, so they are not repeated here. */}
        <section aria-label="At a glance" className="glass card-shadow order-2 overflow-hidden rounded-3xl xl:order-none xl:col-span-12 uw:col-span-4">
          <div className={tileGrid(tiles.length)}>
            {tiles.map((t, i) => (
              <Tile key={t.label} {...t} className={i === tiles.length - 1 ? lastTileSpan(tiles.length) : undefined} />
            ))}
          </div>
        </section>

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

        {/* Right column: check-in, what's coming up, habits, pinned notes */}
        <div className="order-5 space-y-6 xl:order-none xl:col-span-4 uw:col-span-3">
          <Card title="How are you today?" subtitle="Mood and energy">
            <CheckIn mood={note?.mood ?? null} energy={note?.energy ?? null} />
          </Card>

          {comingUp > 0 && (
            <Card title={<><HandHeart size={16} /> Coming up</>} subtitle="Birthdays, people to call and dates to handle">
              <ul className="divide-y divide-line">
                {birthdays.map(({ p, b }) => (
                  <li key={`b-${p.id}`} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden>
                      🎂
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{p.name}</div>
                      <div className="text-xs text-muted">
                        Birthday {inDaysLabel(b!.inDays)}
                        {b!.turns ? `, turns ${b!.turns}` : ""}
                      </div>
                    </div>
                    {b!.inDays === 0 && <ContactedButton id={p.id} />}
                  </li>
                ))}
                {reachOut.slice(0, 3).map((p) => (
                  <li key={`r-${p.id}`} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card-hover text-muted" aria-hidden>
                      <Users size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{p.name}</div>
                      <div className="text-xs text-muted">Time to get in touch</div>
                    </div>
                    <ContactedButton id={p.id} />
                  </li>
                ))}
                {adminDue.slice(0, 4).map((a) => (
                  <AdminRow key={`a-${a.id}`} today={today} item={{ ...a, doneAt: null }} />
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {on("people") && (
                  <Link href="/people" className="inline-flex min-h-8 items-center gap-1 text-muted hover:text-fg">
                    People <ArrowRight size={12} />
                  </Link>
                )}
                {on("admin") && (
                  <Link href="/life-admin" className="inline-flex min-h-8 items-center gap-1 text-muted hover:text-fg">
                    Life admin <ArrowRight size={12} />
                  </Link>
                )}
              </div>
            </Card>
          )}

          {on("health") && (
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
          )}

          {pinnedNotes.length > 0 && (
            <section aria-label="Pinned notes" className="space-y-2">
              <h2 className="label-text flex items-center gap-1.5 px-1">
                <Pin size={12} /> Pinned notes
              </h2>
              <PinnedNotes
                notes={pinnedNotes.map((n) => ({
                  id: n.id,
                  title: n.title,
                  body: n.body,
                  kind: n.kind === "list" ? "list" : "note",
                  pinned: true,
                  updatedAt: n.updatedAt.toISOString(),
                  items: n.items.map((i) => ({ id: i.id, text: i.text, done: i.done })),
                }))}
              />
            </section>
          )}
        </div>

        {/* Brief and quote */}
        <div className="order-6 space-y-6 xl:order-none xl:col-span-12 xl:grid xl:grid-cols-2 xl:gap-6 xl:space-y-0 uw:col-span-3 uw:block uw:space-y-8">
          <Card title={<><Sparkles size={16} /> Morning brief</>} subtitle="Written by AI (Claude) once a day. It can make mistakes.">
            <Suspense fallback={<p className="text-sm text-muted">Writing your morning brief…</p>}>
              <MorningBrief today={today} />
            </Suspense>
          </Card>
          <figure className="glass card-shadow rounded-3xl p-6">
            <Quote size={18} className="text-accent" />
            <blockquote className="display mt-3 text-2xl leading-snug italic">“{quote.text}”</blockquote>
            <figcaption className="mt-3 text-sm text-muted">{quote.author}</figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}

type TileProps = { href: string; icon: React.ReactNode; label: string; value: string; sub: string; tone?: "good" | "bad" };

// Tile grid: how many columns each screen size gets, picked by the number of tiles. When a row is not
// full, the last tile stretches to the end, so no tile sits alone with an empty gap beside it.
// Class names are written out in full so Tailwind keeps them.
const BREAKPOINTS = ["", "sm:", "xl:", "2xl:", "uw:", "uwx:"] as const;
function tileColumns(n: number): number[] {
  const sm = [1, 1, 2, 3, 4, 3, 3, 4, 4, 3][n] ?? 3;
  const xl = [1, 1, 2, 3, 4, 5, 6, 4, 4, 5][n] ?? 5;
  return [2, sm, xl, 9, 2, 4].map((c) => Math.max(1, Math.min(c, n)));
}
const COLS: Record<string, string[]> = {
  "": ["", "grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4", "grid-cols-5", "grid-cols-6", "grid-cols-7", "grid-cols-8", "grid-cols-9"],
  "sm:": ["", "sm:grid-cols-1", "sm:grid-cols-2", "sm:grid-cols-3", "sm:grid-cols-4", "sm:grid-cols-5", "sm:grid-cols-6", "sm:grid-cols-7", "sm:grid-cols-8", "sm:grid-cols-9"],
  "xl:": ["", "xl:grid-cols-1", "xl:grid-cols-2", "xl:grid-cols-3", "xl:grid-cols-4", "xl:grid-cols-5", "xl:grid-cols-6", "xl:grid-cols-7", "xl:grid-cols-8", "xl:grid-cols-9"],
  "2xl:": ["", "2xl:grid-cols-1", "2xl:grid-cols-2", "2xl:grid-cols-3", "2xl:grid-cols-4", "2xl:grid-cols-5", "2xl:grid-cols-6", "2xl:grid-cols-7", "2xl:grid-cols-8", "2xl:grid-cols-9"],
  "uw:": ["", "uw:grid-cols-1", "uw:grid-cols-2", "uw:grid-cols-3", "uw:grid-cols-4", "uw:grid-cols-5", "uw:grid-cols-6", "uw:grid-cols-7", "uw:grid-cols-8", "uw:grid-cols-9"],
  "uwx:": ["", "uwx:grid-cols-1", "uwx:grid-cols-2", "uwx:grid-cols-3", "uwx:grid-cols-4", "uwx:grid-cols-5", "uwx:grid-cols-6", "uwx:grid-cols-7", "uwx:grid-cols-8", "uwx:grid-cols-9"],
};
const SPANS: Record<string, string[]> = {
  "": ["", "col-span-1", "col-span-2", "col-span-3", "col-span-4", "col-span-5"],
  "sm:": ["", "sm:col-span-1", "sm:col-span-2", "sm:col-span-3", "sm:col-span-4", "sm:col-span-5"],
  "xl:": ["", "xl:col-span-1", "xl:col-span-2", "xl:col-span-3", "xl:col-span-4", "xl:col-span-5"],
  "2xl:": ["", "2xl:col-span-1", "2xl:col-span-2", "2xl:col-span-3", "2xl:col-span-4", "2xl:col-span-5"],
  "uw:": ["", "uw:col-span-1", "uw:col-span-2", "uw:col-span-3", "uw:col-span-4", "uw:col-span-5"],
  "uwx:": ["", "uwx:col-span-1", "uwx:col-span-2", "uwx:col-span-3", "uwx:col-span-4", "uwx:col-span-5"],
};
function tileGrid(n: number) {
  const cols = tileColumns(n);
  return ["-ml-px -mt-px grid", ...BREAKPOINTS.map((bp, i) => COLS[bp][Math.min(cols[i], 9)])].join(" ");
}
function lastTileSpan(n: number) {
  const cols = tileColumns(n);
  return BREAKPOINTS.map((bp, i) => {
    const c = cols[i];
    const left = n % c;
    return SPANS[bp][Math.min(left === 0 ? 1 : c - left + 1, 5)];
  }).join(" ");
}

function Tile({ href, icon, label, value, sub, tone, className = "" }: TileProps & { className?: string }) {
  return (
    <Link href={href} className={`block border-l border-t border-line px-5 py-4 transition-colors hover:bg-card-hover focus-visible:-outline-offset-2 ${className}`}>
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="figure mt-1.5 truncate text-2xl leading-tight">{value}</div>
      <div className={`truncate text-xs ${tone === "good" ? "text-good" : tone === "bad" ? "text-danger" : "text-muted"}`}>{sub}</div>
    </Link>
  );
}

function eurShort(v: number) {
  return formatMoney(v, "EUR", { decimals: 0 });
}
