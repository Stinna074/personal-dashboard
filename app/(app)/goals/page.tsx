import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { keyResultSourceOptions, syncKeyResults } from "@/lib/goals/sources";
import { PageHeader, WidePage, statRow } from "@/components/ui";
import { Ring } from "@/components/charts/ring";
import { GoalsBoard, type GoalView } from "@/components/goals/goals-ui";

function quarterRange(year: number, q: number) {
  const startMonth = (q - 1) * 3 + 1;
  const start = `${year}-${String(startMonth).padStart(2, "0")}-01`;
  const endDate = new Date(Date.UTC(year, startMonth + 2, 0));
  return { start, end: endDate.toISOString().slice(0, 10) };
}

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ year?: string; q?: string }> }) {
  const params = await searchParams;
  const today = todayKey();
  const thisYear = Number(today.slice(0, 4));
  const currentQ = Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1;
  const year = Number(params.year) >= 2000 && Number(params.year) <= 2100 ? Number(params.year) : thisYear;
  const quarter = params.q === "all" ? null : Number(params.q) >= 1 && Number(params.q) <= 4 ? Number(params.q) : year === thisYear ? currentQ : null;

  await syncKeyResults();
  const [goals, habits, projects, openTasks, sources] = await Promise.all([
    db.goal.findMany({
      where: { year },
      orderBy: { title: "asc" },
      include: {
        objectives: {
          orderBy: [{ quarter: "asc" }, { title: "asc" }],
          include: {
            keyResults: {
              orderBy: { title: "asc" },
              include: {
                tasks: { select: { id: true, done: true } },
                habits: { select: { id: true, name: true, logs: { select: { day: true } } } },
                projects: { select: { id: true, name: true, status: true } },
              },
            },
          },
        },
      },
    }),
    db.habit.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.project.findMany({ where: { status: { not: "done" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.task.findMany({ where: { done: false, day: { gte: today } }, orderBy: [{ day: "asc" }, { sortOrder: "asc" }], select: { id: true, title: true, day: true } }),
    keyResultSourceOptions(),
  ]);

  const view: GoalView[] = goals.map((g) => {
    const objectives = g.objectives.map((o) => {
      const { start, end } = quarterRange(year, o.quarter);
      // How far through the quarter we are (0-1). Past quarters = 1, future = 0.
      const total = (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
      const elapsed = today < start ? 0 : today > end ? 1 : ((Date.parse(today) - Date.parse(start)) / 86_400_000 + 1) / total;
      const keyResults = o.keyResults.map((kr) => {
        const progress = Math.round(Math.min(Math.max((kr.current - kr.startValue) / (kr.target - kr.startValue), 0), 1) * 100);
        return {
          id: kr.id,
          title: kr.title,
          startValue: kr.startValue,
          target: kr.target,
          current: kr.current,
          unit: kr.unit,
          source: kr.source,
          sourceLabel: sources.find((o) => o.value === kr.source)?.label ?? null,
          progress,
          onTrack: elapsed === 0 || progress >= elapsed * 100 * 0.8,
          tasksDone: kr.tasks.filter((t) => t.done).length,
          tasksOpen: kr.tasks.filter((t) => !t.done).length,
          habitCheckins: kr.habits.reduce((s, h) => s + h.logs.filter((l) => l.day >= start && l.day <= end).length, 0),
          habits: kr.habits.map((h) => h.name),
          projects: kr.projects.map((p) => ({ name: p.name, status: p.status })),
          habitIds: kr.habits.map((h) => h.id),
          projectIds: kr.projects.map((p) => p.id),
          taskIds: kr.tasks.filter((t) => !t.done).map((t) => t.id),
        };
      });
      const progress = keyResults.length ? Math.round(keyResults.reduce((s, k) => s + k.progress, 0) / keyResults.length) : 0;
      return { id: o.id, quarter: o.quarter, title: o.title, progress, keyResults };
    });
    const progress = objectives.length ? Math.round(objectives.reduce((s, o) => s + o.progress, 0) / objectives.length) : 0;
    return { id: g.id, title: g.title, progress, objectives };
  });

  const qKRs = view.flatMap((g) => g.objectives.filter((o) => quarter === null || o.quarter === quarter).flatMap((o) => o.keyResults));
  const qProgress = qKRs.length ? Math.round(qKRs.reduce((s, k) => s + k.progress, 0) / qKRs.length) : 0;
  const onTrack = qKRs.filter((k) => k.onTrack).length;
  const linked = qKRs.reduce((s, k) => s + k.tasksDone + k.habitCheckins, 0);
  const href = (y: number, q: number | "all" | null) => `/goals?year=${y}${q ? `&q=${q}` : ""}`;
  const chip = (on: boolean) =>
    `rounded-full px-3 py-1 text-xs transition-colors ${on ? "bg-brand font-medium" : "border border-line text-muted hover:bg-card-hover hover:text-fg"}`;

  return (
    <WidePage
      aside={
        <>
      <PageHeader
        title="Goals" subtitle="Each yearly goal splits into quarterly objectives with measurable key results."
        actions={
          <div className="glass flex items-center gap-1 rounded-full p-1">
          <Link href={href(year - 1, "all")} aria-label="Previous year" className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
            <ChevronLeft size={18} />
          </Link>
          <span className="w-14 text-center font-semibold">{year}</span>
          <Link href={href(year + 1, "all")} aria-label="Next year" className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
            <ChevronRight size={18} />
          </Link>
    </div>
  }
/>

      <div className="flex flex-wrap gap-1.5">
        <Link href={href(year, "all")} className={chip(quarter === null)}>
          Whole year
        </Link>
        {[1, 2, 3, 4].map((q) => (
          <Link key={q} href={href(year, q)} className={chip(quarter === q)}>
            Q{q}
            {year === thisYear && q === currentQ ? " (now)" : ""}
          </Link>
        ))}
      </div>

      <div className={statRow}>
        {[
          { label: quarter ? `Q${quarter} progress` : `${year} progress`, value: `${qProgress}%`, pct: qProgress, color: "var(--c1)", note: `Average of ${qKRs.length} key results` },
          { label: "Key results on track", value: `${onTrack}/${qKRs.length}`, pct: qKRs.length ? (onTrack / qKRs.length) * 100 : 0, color: "var(--c2)", note: "Compared with how far the quarter is" },
          { label: "Linked work done", value: String(linked), pct: Math.min(linked, 100), color: "var(--c3)", note: "Tasks done + habit check-ins on linked key results" },
        ].map((s) => (
          <section key={s.label} className="glass card-shadow flex items-center gap-4 rounded-3xl p-5">
            <Ring percent={s.pct} color={s.color} size={64} />
            <div>
              <div className="figure text-3xl">{s.value}</div>
              <div className="font-medium">{s.label}</div>
              <div className="text-xs text-muted">{s.note}</div>
            </div>
          </section>
        ))}
      </div>
        </>
      }
    >
      <div className="xl:col-span-12">
        <GoalsBoard goals={view} year={year} quarter={quarter} options={{ habits, projects, tasks: openTasks, sources }} />
      </div>
    </WidePage>
  );
}
