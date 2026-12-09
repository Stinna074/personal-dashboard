import Link from "next/link";
import { getInsights } from "@/lib/insights";
import { InsightsCard } from "@/components/habits/insights-card";
import { reviewAnswered } from "@/lib/review-types";
import { Suspense } from "react";
import { CalendarCheck, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { addDays, eur, formatDay, todayKey, weekStart } from "@/lib/dates";
import { computeWeekStats, defaultReviewWeek, generateReview, isoWeekNumber, type WeekStats } from "@/lib/review";
import type { ReviewAnswer } from "@/lib/review-types";
import { money } from "@/lib/stats/trading";
import { aiConfigured } from "@/lib/ai/client";
import { Card, PageHeader } from "@/components/ui";
import { Ring } from "@/components/charts/ring";
import { RichText } from "@/components/rich-text";
import { GenerateReviewButton, ReflectionForm } from "@/components/review/review-ui";

const range = (start: string) => `${formatDay(start).slice(0, 5)} – ${formatDay(addDays(start, 6))}`;

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const params = await searchParams;
  const today = todayKey();
  const fallback = defaultReviewWeek(today);
  const week = params.week && /^\d{4}-\d{2}-\d{2}$/.test(params.week) ? weekStart(params.week) : fallback;
  const thisWeek = weekStart(today);
  const insights = await getInsights(today);
  const archive = await db.weeklyReview.findMany({ orderBy: { weekStart: "desc" }, select: { weekStart: true, stats: true } });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekly review" subtitle="The week in numbers, 3 reflection questions and one change for next week."
        actions={
          <div className="glass flex items-center gap-1 rounded-full p-1">
          <Link href={`/review?week=${addDays(week, -7)}`} aria-label="Previous week" className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
            <ChevronLeft size={18} />
          </Link>
          <div className="text-center leading-tight">
            <div className="font-semibold">Week {isoWeekNumber(week)}</div>
            <div className="text-xs text-muted tabular-nums">{range(week)}</div>
          </div>
          {week < thisWeek ? (
            <Link href={`/review?week=${addDays(week, 7)}`} aria-label="Next week" className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
              <ChevronRight size={18} />
            </Link>
          ) : (
            <span className="p-1.5 opacity-30">
              <ChevronRight size={18} />
            </span>
          )}
    </div>
  }
/>

      <Suspense
        key={week}
        fallback={
          <Card>
            <p className="flex items-center gap-2 text-sm text-muted">
              <Sparkles size={16} className="motion-safe:animate-pulse text-accent" /> Putting your week together…
            </p>
          </Card>
        }
      >
        <ReviewBody week={week} auto={week === fallback} />
      </Suspense>

      <InsightsCard {...insights} />

      <Card title={<><CalendarCheck size={14} /> Archive</>}>
        {archive.length === 0 ? (
          <p className="text-sm text-muted">Your saved reviews appear here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {archive.map((r) => {
              const s = JSON.parse(r.stats) as WeekStats;
              return (
                <li key={r.weekStart}>
                  <Link href={`/review?week=${r.weekStart}`} className={`flex flex-wrap items-center gap-x-6 gap-y-1 py-2.5 text-sm hover:text-accent ${r.weekStart === week ? "text-accent" : ""}`}>
                    <span className="font-medium whitespace-nowrap sm:w-60">
                      Week {isoWeekNumber(r.weekStart)}, <span className="tabular-nums">{range(r.weekStart)}</span>
                    </span>
                    <span className="text-muted">Tasks {s.tasks.completionPct}%</span>
                    <span className="text-muted">Habits {s.habits.consistencyPct}%</span>
                    <span className="text-muted">Trading {money(s.trading.netPnl, { sign: true })}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

async function ReviewBody({ week, auto }: { week: string; auto: boolean }) {
  let review = await db.weeklyReview.findUnique({ where: { weekStart: week } });
  let error: string | undefined;
  if (!review && auto) {
    error = (await generateReview(week)).error;
    review = await db.weeklyReview.findUnique({ where: { weekStart: week } });
  }

  if (!review) {
    const preview = await computeWeekStats(week);
    return (
      <>
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-medium">No review saved for this week yet.</p>
              <p className="text-sm text-muted">Generate it to save the numbers{aiConfigured() ? ", get a summary from Claude" : ""} and answer 3 reflection questions.</p>
            </div>
            <GenerateReviewButton week={week} label="Generate review" primary />
          </div>
        </Card>
        <StatsView stats={preview} />
      </>
    );
  }

  const stats = JSON.parse(review.stats) as WeekStats;
  const answers = review.answers ? (JSON.parse(review.answers) as ReviewAnswer[]) : [];
  return (
    <>
      <div className="grid gap-6 xl:grid-cols-12">
        <Card
          className="xl:col-span-7"
          title={<><Sparkles size={14} /> Summary</>}
          subtitle={review.summary ? "Written by AI (Claude) from your numbers. It can make mistakes." : undefined}
          action={<GenerateReviewButton week={week} label="Refresh numbers" />}
        >
          {review.summary ? (
            <RichText text={review.summary} ai />
          ) : (
            <p className="text-sm text-muted">
              {error ?? (aiConfigured() ? "No summary yet. Press Refresh numbers to try again." : "Add your Claude API key on the Settings page to get a written summary from Claude.")}
            </p>
          )}
          <p className="mt-4 text-xs text-muted">
            Numbers from {formatDay(review.updatedAt.toISOString().slice(0, 10))}
            {stats.week.complete ? "" : ". The week was still running"}
            {reviewAnswered(review.answers) ? "" : ". Answer the reflection questions to finish this review"}
          </p>
        </Card>
        <Card className="xl:col-span-5" title="Reflection">
          <ReflectionForm week={week} initial={answers} />
        </Card>
      </div>
      <StatsView stats={stats} />
    </>
  );
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  );
}

function StatsView({ stats: s }: { stats: WeekStats }) {
  const tiles = [
    { label: "Tasks done", value: `${s.tasks.done}/${s.tasks.planned}`, pct: s.tasks.completionPct, color: "var(--c1)", note: `${s.tasks.completionPct}%, top 3: ${s.tasks.top3Done}/${s.tasks.top3Planned}` },
    { label: "Habit consistency", value: `${s.habits.consistencyPct}%`, pct: s.habits.consistencyPct, color: "var(--c2)", note: `${s.habits.rows.length} habits` },
    {
      label: "Trading P&L",
      value: money(s.trading.netPnl, { sign: true }),
      pct: s.trading.winRatePct ?? 0,
      color: "var(--c3)",
      note: `${s.trading.trades} trades, win rate ${s.trading.winRatePct ?? 0}%`,
    },
    { label: "Key results", value: `${s.okrs.avgProgress}%`, pct: s.okrs.avgProgress, color: "var(--c1)", note: `${s.okrs.quarter} average progress` },
  ];
  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <section key={t.label} className="glass card-shadow flex items-center gap-4 rounded-3xl p-5">
            <Ring percent={t.pct} color={t.color} size={60} />
            <div className="min-w-0">
              <div className="figure text-3xl">{t.value}</div>
              <div className="font-medium">{t.label}</div>
              <div className="text-xs text-muted">{t.note}</div>
            </div>
          </section>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3 uw:grid-cols-4 uwx:grid-cols-6">
        <Card title="Habits this week">
          {s.habits.rows.length === 0 ? (
            <p className="text-sm text-muted">No habits yet.</p>
          ) : (
            <ul className="space-y-3">
              {s.habits.rows.map((h) => (
                <li key={h.name}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{h.name}</span>
                    <span className="text-muted tabular-nums">
                      {h.done}/{h.target}
                    </span>
                  </div>
                  <Bar pct={h.pct} color="var(--c2)" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Trading">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Stat label="Net P&L" value={money(s.trading.netPnl, { sign: true })} />
            <Stat label="Win rate" value={s.trading.winRatePct == null ? "–" : `${s.trading.winRatePct}%`} />
            <Stat label="Average R" value={s.trading.avgR == null ? "–" : s.trading.avgR.toLocaleString("nl-NL")} />
            <Stat label="Rules broken" value={String(s.trading.rulesBroken)} />
          </dl>
          {s.trading.mistakes.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 label-text text-muted">Mistakes</div>
              <ul className="space-y-1 text-sm">
                {s.trading.mistakes.slice(0, 5).map((m) => (
                  <li key={m.name} className="flex justify-between">
                    <span>{m.name}</span>
                    <span className="text-muted">{m.count}×</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {s.trading.accounts.map((a) => (
            <p key={a.name} className="mt-3 text-xs text-muted">
              {a.name}: balance {money(a.balance)}, {money(a.distanceToMaxLossLimit)} above the max loss limit
            </p>
          ))}
        </Card>

        <Card title="Tasks that slipped">
          {s.tasks.slippedTitles.length === 0 ? (
            <p className="text-sm text-muted">{s.tasks.planned ? "Nothing slipped." : "No tasks planned this week."}</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {s.tasks.slippedTitles.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Content">
          <p className="text-sm">
            <span className="figure text-3xl">{s.content.posted}</span> <span className="text-muted">videos posted, {s.content.planned} were planned</span>
          </p>
          {s.content.postedTitles.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {s.content.postedTitles.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Money">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Stat label="Spent this week" value={eur(s.money.weekExpenses)} />
            <Stat label={`Spent in ${s.money.month.split("-").reverse().join("-")}`} value={`${eur(s.money.monthSpent)} / ${eur(s.money.monthBudget)}`} />
          </dl>
          {s.money.overBudget.length > 0 ? (
            <ul className="mt-3 space-y-1 text-sm">
              {s.money.overBudget.map((c) => (
                <li key={c.name} className="flex justify-between text-danger">
                  <span>{c.name} over budget</span>
                  <span className="tabular-nums">
                    {eur(c.spent)} / {eur(c.budget)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">All categories within budget so far.</p>
          )}
        </Card>

        <Card title="Health">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Stat label="Average sleep" value={s.health.avgSleep == null ? "–" : `${s.health.avgSleep.toLocaleString("nl-NL")} h`} />
            <Stat label="Sleep quality" value={s.health.avgQuality == null ? "–" : `${s.health.avgQuality.toLocaleString("nl-NL")} / 5`} />
            <Stat label="Workouts" value={String(s.health.workouts)} />
            <Stat label="Journal days" value={`${s.health.journalDays}/7`} />
            <Stat label="Mood" value={s.health.avgMood == null ? "–" : `${s.health.avgMood.toLocaleString("nl-NL")} / 5`} />
            <Stat label="Energy" value={s.health.avgEnergy == null ? "–" : `${s.health.avgEnergy.toLocaleString("nl-NL")} / 5`} />
            <Stat label="Focus" value={s.tasks.focusMinutes ? `${Math.round((s.tasks.focusMinutes / 60) * 10) / 10} h`.replace(".", ",") : "–"} />
          </dl>
        </Card>
      </div>

      <Card title={`Key results, ${s.okrs.quarter}`}>
        {s.okrs.keyResults.length === 0 ? (
          <p className="text-sm text-muted">No key results for this quarter.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {s.okrs.keyResults.map((k) => (
              <li key={k.title}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span>{k.title}</span>
                  <span className="shrink-0 text-muted tabular-nums">{k.progress}%</span>
                </div>
                <Bar pct={k.progress} color="var(--c1)" />
                <div className="mt-1 text-xs text-muted">{k.objective}</div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-card-hover/60 px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
