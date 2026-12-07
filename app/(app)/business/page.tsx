import { db } from "@/lib/db";
import { addDays, dayKey, formatDay, todayKey, weekStart } from "@/lib/dates";
import { Card, PageHeader } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { ContentBoard } from "@/components/business/content-board";
import { Projects } from "@/components/business/projects";
import { Inbox } from "@/components/business/inbox";

export default async function BusinessPage() {
  const today = todayKey();
  const [accounts, items, projects, inbox, keyResults] = await Promise.all([
    db.contentAccount.findMany({ orderBy: { name: "asc" } }),
    db.contentItem.findMany({ orderBy: [{ plannedDay: "asc" }, { createdAt: "asc" }] }),
    db.project.findMany({ include: { tasks: { where: { done: false }, select: { id: true } } }, orderBy: [{ deadline: "asc" }, { createdAt: "asc" }] }),
    db.inboxItem.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.keyResult.findMany({ include: { objective: true }, orderBy: { title: "asc" } }),
  ]);

  // Posts per week for the last 8 weeks
  const thisWeek = weekStart(today);
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(thisWeek, (i - 7) * 7));
  const postsPerWeek = weeks.map((w) => ({
    label: `Week of ${formatDay(w).slice(0, 5)}`,
    value: items.filter((i) => i.postedDay && i.postedDay >= w && i.postedDay <= addDays(w, 6)).length,
  }));
  const postedThisMonth = items.filter((i) => i.postedDay?.startsWith(today.slice(0, 7))).length;
  const pipeline = items.filter((i) => i.stage !== "posted");
  const activeProjects = projects.filter((p) => p.status === "active");
  const overdue = projects.filter((p) => p.deadline && p.deadline < today && p.status !== "done").length;
  const openInbox = inbox.filter((i) => !i.processed).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Business & content" subtitle="TikTok pipeline, side projects and your ideas inbox." />

      <div className="grid gap-6 md:grid-cols-3">
        <StatCard title="Posted this month" value={String(postedThisMonth)} note="Bars: videos posted per week (8 weeks)" chart={{ kind: "bar", color: "var(--c1)", unit: " videos", points: postsPerWeek }} />
        <StatCard
          title="In the pipeline"
          value={String(pipeline.length)}
          note={`${pipeline.filter((i) => i.stage === "idea").length} ideas · ${pipeline.filter((i) => i.stage === "script").length} scripts · ${pipeline.filter((i) => i.stage === "filmed").length} filmed`}
          chart={{
            kind: "bar",
            color: "var(--c2)",
            unit: " videos",
            points: ["idea", "script", "filmed", "posted"].map((s) => ({ label: s[0].toUpperCase() + s.slice(1), value: items.filter((i) => i.stage === s).length })),
          }}
        />
        <section className="card-shadow rounded-2xl border border-line bg-card p-5">
          <div className="text-3xl font-bold tabular-nums">{activeProjects.length}</div>
          <div className="mt-0.5 font-medium">Active projects</div>
          <p className="mt-1 text-xs text-muted">
            {overdue > 0 ? <span className="font-medium text-rose-400">{overdue} past deadline · </span> : null}
            {openInbox} ideas waiting in the inbox
          </p>
        </section>
      </div>

      <Card title="TikTok content board" action={<span className="text-xs text-muted">Drag cards between columns, or use the arrows</span>}>
        <ContentBoard
          today={today}
          accounts={accounts.map((a) => ({ id: a.id, name: a.name, handle: a.handle }))}
          items={items.map((i) => ({ id: i.id, title: i.title, accountId: i.accountId, stage: i.stage as "idea", script: i.script, plannedDay: i.plannedDay, postedDay: i.postedDay }))}
        />
      </Card>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card title="Side projects" className="xl:col-span-3">
          <Projects
            today={today}
            keyResults={keyResults.map((k) => ({ id: k.id, title: `${k.title} (Q${k.objective.quarter})` }))}
            projects={projects.map((p) => ({ id: p.id, name: p.name, status: p.status, nextAction: p.nextAction, deadline: p.deadline, keyResultId: p.keyResultId, openTasks: p.tasks.length }))}
          />
        </Card>
        <Card title="Ideas inbox" className="xl:col-span-2">
          <Inbox items={inbox.map((i) => ({ id: i.id, text: i.text, processed: i.processed, created: formatDay(dayKey(i.createdAt)) }))} />
        </Card>
      </div>
    </div>
  );
}
