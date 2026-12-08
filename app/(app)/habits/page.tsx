import os from "node:os";
import { Activity, Flame, HeartPulse, Footprints, Moon } from "lucide-react";
import { db } from "@/lib/db";
import { addDays, addMonths, formatDayLong, formatMonth, todayKey } from "@/lib/dates";
import { dailyConsistency, getHabits, monthHeatmap } from "@/lib/stats/habits";
import { Card, PageHeader, WidePage } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { HabitChecklist } from "@/components/habits/habit-checklist";
import { HabitHeatmap } from "@/components/habits/habit-heatmap";
import { HabitManager } from "@/components/habits/habit-manager";
import { HealthLog } from "@/components/habits/health-log";
import { HealthConnect } from "@/components/habits/health-connect";
import { BarSparkline } from "@/components/charts/sparkline";
import { LineChart } from "@/components/charts/line-chart";
import { StackedBars } from "@/components/charts/stacked-bars";
import { getHealth, hoursMinutes, sleepByDay } from "@/lib/health/stats";
import { getInsights } from "@/lib/insights";
import { InsightsCard } from "@/components/habits/insights-card";
import { JournalHistory } from "@/components/habits/journal-history";
import { cfg } from "@/lib/config";

type Search = { month?: string; habit?: string; day?: string; jq?: string };

export default async function HabitsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const today = todayKey();
  const thisMonth = today.slice(0, 7);
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) && params.month <= thisMonth ? params.month : thisMonth;
  const logDay = params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) && params.day <= today ? params.day : today;

  const jq = (params.jq ?? "").trim().slice(0, 100);
  const journalWhere = { journal: jq ? { contains: jq } : { not: null } };
  const [health, allHabits, note, workouts, sleepRows, insights, journalEntries, journalTotal] = await Promise.all([
    getHealth(today, 30),
    getHabits(today, { includeArchived: true }),
    db.dailyNote.findUnique({ where: { day: logDay } }),
    db.workout.findMany({ where: { day: logDay }, orderBy: { createdAt: "asc" } }),
    sleepByDay(addDays(today, -13) < logDay ? addDays(today, -13) : logDay, today),
    getInsights(today),
    db.dailyNote.findMany({ where: journalWhere, orderBy: { day: "desc" }, take: 30, select: { day: true, journal: true } }),
    db.dailyNote.count({ where: journalWhere }),
  ]);
  const habits = allHabits.filter((h) => h.active);
  const daily = habits.filter((h) => h.frequency === "daily");
  const weekly = habits.filter((h) => h.frequency === "weekly");
  const selected = habits.find((h) => h.id === params.habit) ?? null;

  // Links keep the other choices on the page.
  const href = (change: Partial<Search>) => {
    const next = { month, habit: selected?.id, day: logDay, jq: jq || undefined, ...change };
    const q = new URLSearchParams();
    if (next.month && next.month !== thisMonth) q.set("month", next.month);
    if (next.habit) q.set("habit", next.habit);
    if (next.day && next.day !== today) q.set("day", next.day);
    if (next.jq) q.set("jq", next.jq);
    const s = q.toString();
    return `/habits${s ? `?${s}` : ""}`;
  };

  // Stats
  const consistency = dailyConsistency(habits, today, 14);
  const doneToday = daily.filter((h) => h.doneToday).length;
  const best = [...daily].sort((a, b) => b.streak - a.streak)[0];
  const avg14 = Math.round(consistency.reduce((s, d) => s + d.value, 0) / consistency.length);
  const sleepPoints = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(today, i - 13);
    const hours = sleepRows.get(day)?.hours ?? 0;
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

  // Apple Health numbers
  const h = health;
  const fmt = (v: number | null | undefined, d = 0) => (v === null || v === undefined ? "–" : v.toLocaleString("nl-NL", { maximumFractionDigits: d }));
  const stepsToday = h.latest.steps?.day === today ? h.latest.steps.value : null;
  const lastSleep = h.latest.sleep_total;
  const sleepAvg = h.avg7.sleep_total ?? (avgSleep || null);
  const series = (m: string, n = 14) => h.series[m].slice(-n).map((p) => ({ label: p.label, value: p.value ?? 0 }));
  const line = (m: string) => h.series[m].filter((p) => p.value !== null).map((p) => ({ label: p.label, value: Math.round(p.value! * 10) / 10 }));
  const sleepBars = h.series.sleep_total.slice(-14).map((p, i) => {
    const at = (m: string) => h.series[m].slice(-14)[i].value ?? 0;
    const staged = at("sleep_deep") + at("sleep_rem") + at("sleep_core");
    return {
      label: p.label,
      parts: staged
        ? [
            { name: "Deep", value: at("sleep_deep"), color: "var(--c2)" },
            { name: "Core", value: at("sleep_core"), color: "var(--c3)" },
            { name: "REM", value: at("sleep_rem"), color: "var(--c1)" },
          ]
        : [{ name: "Asleep", value: p.value ?? 0, color: "var(--c2)" }],
    };
  });
  const port = process.env.PORT ?? "3000";
  const lanUrls = Object.values(os.networkInterfaces())
    .flat()
    .filter((n) => n && n.family === "IPv4" && !n.internal)
    .map((n) => `http://${n!.address}:${port}/api/health/ingest`);

  return (
    <WidePage
      aside={
        <>
      <PageHeader title="Health & habits" subtitle={`${formatDayLong(today)}. Apple Health from your HLTH tracker, daily habits, sleep and journal.`} />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4 uw:gap-8">
        <StatCard
          icon={<Footprints size={16} />}
          highlight
          title="Steps today"
          value={fmt(stepsToday)}
          note={h.avg7.steps ? `7-day average ${fmt(h.avg7.steps)}` : "From Apple Health"}
          chart={{ kind: "bar", color: "var(--c1)", unit: " steps", points: series("steps") }}
        />
        <StatCard
          icon={<Moon size={16} />}
          title="Last night"
          value={lastSleep ? hoursMinutes(lastSleep.value) : avgSleep ? hoursMinutes(sleepPoints.at(-1)?.value || null) : "–"}
          note={sleepAvg ? `7-night average ${hoursMinutes(sleepAvg)}` : "Sleep from Apple Health or the log below"}
          chart={{ kind: "bar", color: "var(--c2)", unit: " h", points: h.hasData ? series("sleep_total").map((p) => ({ ...p, value: Math.round(p.value * 10) / 10 })) : sleepPoints }}
        />
        <StatCard
          icon={<HeartPulse size={16} />}
          title="Resting heart rate"
          value={h.latest.resting_hr ? `${fmt(h.latest.resting_hr.value)} bpm` : "–"}
          note={h.latest.hrv ? `HRV ${fmt(h.latest.hrv.value)} ms, 7-day average ${fmt(h.avg7.hrv)} ms` : "HRV appears here too"}
          chart={h.hasData ? { kind: "area", color: "var(--c3)", unit: " bpm", points: line("resting_hr").slice(-14) } : undefined}
        />
        <StatCard
          icon={<Flame size={16} />}
          title="Daily habits today"
          value={`${doneToday}/${daily.length}`}
          note={`14-day average ${avg14}% done${best ? `, best streak ${best.streak} days` : ""}`}
          trend={daily.length && (doneToday / daily.length) * 100 >= avg14 ? "up" : "down"}
          chart={{ kind: "area", color: "var(--c1)", unit: "%", max: 100, points: consistency }}
        />
      </div>
        </>
      }
    >
      {h.hasData && (
        <>
          <Card className="xl:col-span-4 uw:col-span-3" title={<><Moon size={16} /> Sleep stages</>} subtitle="Last 14 nights">
            <StackedBars bars={sleepBars} unit="hours" ariaLabel="Sleep per night by stage" />
          </Card>
          <Card className="xl:col-span-4 uw:col-span-3" title={<><HeartPulse size={16} /> Heart</>} subtitle="Resting heart rate and HRV, 30 days">
            {line("resting_hr").length > 1 ? <LineChart points={line("resting_hr")} color="var(--c1)" unit="number" ariaLabel="Resting heart rate" /> : <p className="text-sm text-muted">No resting heart rate yet.</p>}
            {line("hrv").length > 1 && (
              <div className="mt-3">
                <div className="mb-1 text-xs font-medium text-muted">HRV (ms)</div>
                <LineChart points={line("hrv")} color="var(--c2)" unit="number" ariaLabel="Heart rate variability" />
              </div>
            )}
          </Card>
          <Card className="xl:col-span-4 uw:col-span-3" title={<><Activity size={16} /> Activity</>} subtitle="Last 30 days">
            <div className="mb-1 text-xs font-medium text-muted">Steps per day</div>
            <BarSparkline points={series("steps", 30)} color="var(--c1)" ariaLabel="Steps per day" />
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <HealthMetric label="Active energy" value={h.avg7.active_energy ? `${fmt(h.avg7.active_energy)} kcal` : "–"} note="7-day avg" />
              <HealthMetric label="Exercise" value={h.avg7.exercise_min ? `${fmt(h.avg7.exercise_min)} min` : "–"} note="7-day avg" />
              <HealthMetric label="Distance" value={h.avg7.distance ? `${fmt(h.avg7.distance, 1)} km` : "–"} note="7-day avg" />
              <HealthMetric label="Blood oxygen" value={h.latest.spo2 ? `${fmt(h.latest.spo2.value)}%` : "–"} note="latest" />
              <HealthMetric label="VO2 max" value={h.latest.vo2max ? fmt(h.latest.vo2max.value, 1) : "–"} note="latest" />
              <HealthMetric label="Weight" value={h.latest.weight ? `${fmt(h.latest.weight.value, 1)} kg` : "–"} note="latest" />
            </dl>
          </Card>
        </>
      )}
      <Card className={`xl:col-span-12 ${h.hasData ? "uw:col-span-3" : "uw:col-span-4"}`} title="Apple Health link" subtitle={h.hasData ? "Connected" : "Not connected yet"}>
        <HealthConnect urls={lanUrls.length ? lanUrls : [`http://localhost:${port}/api/health/ingest`]} tokenSet={(cfg("HEALTH_TOKEN") ?? "").length >= 16} lastDay={h.lastDay} />
      </Card>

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

      <Card title="Health log" className="scroll-mt-6 xl:col-span-12 uw:col-span-4" id="health-log">
        <HealthLog
          day={logDay}
          dayLabel={logDay === today ? `Today, ${formatDayLong(logDay).split(" ")[1]}` : formatDayLong(logDay)}
          prevHref={href({ day: addDays(logDay, -1) })}
          nextHref={logDay < today ? href({ day: addDays(logDay, 1) }) : null}
          sleepHours={note?.sleepHours ?? null}
          appleSleepHours={sleepRows.get(logDay)?.source === "apple" ? sleepRows.get(logDay)!.hours : null}
          sleepQuality={note?.sleepQuality ?? null}
          journal={note?.journal ?? ""}
          workouts={workouts.map((w) => ({ id: w.id, type: w.type, minutes: w.minutes, notes: w.notes }))}
        />
      </Card>

      <InsightsCard {...insights} className="xl:col-span-12" />

      <Card title="Journal history" subtitle="Everything you wrote in the health log" className="xl:col-span-12">
        <JournalHistory
          entries={journalEntries.map((e) => ({ day: e.day, journal: e.journal ?? "" }))}
          query={jq}
          total={journalTotal}
          keep={Object.fromEntries(
            Object.entries({ month: month !== thisMonth ? month : "", habit: selected?.id ?? "", day: logDay !== today ? logDay : "" }).filter(([, v]) => v),
          )}
          editHref={(day) => (day ? `${href({ day })}#health-log` : href({ jq: undefined }))}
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

function HealthMetric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl bg-card-hover px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="figure mt-0.5 text-lg">{value}</dd>
      <div className="text-[11px] text-muted">{note}</div>
    </div>
  );
}
