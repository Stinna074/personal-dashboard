import { FolderKanban, Lightbulb } from "lucide-react";
import { db } from "@/lib/db";
import { dayKey, formatDay, todayKey } from "@/lib/dates";
import { Card, PageHeader, WidePage } from "@/components/ui";
import { Projects } from "@/components/business/projects";
import { Inbox } from "@/components/business/inbox";

export default async function BusinessPage() {
  const today = todayKey();
  const [projects, inbox, keyResults] = await Promise.all([
    db.project.findMany({ include: { tasks: { where: { done: false }, select: { id: true } } }, orderBy: [{ deadline: "asc" }, { createdAt: "asc" }] }),
    db.inboxItem.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.keyResult.findMany({ include: { objective: true }, orderBy: { title: "asc" } }),
  ]);

  const activeProjects = projects.filter((p) => p.status === "active");
  const overdue = projects.filter((p) => p.deadline && p.deadline < today && p.status !== "done").length;
  const openInbox = inbox.filter((i) => !i.processed).length;

  return (
    <WidePage
      aside={
        <>
      <PageHeader title="Business" subtitle="Side projects and the ideas inbox. The TikTok board lives on Social." />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3 uw:gap-8">
        <section className="glass card-shadow flex flex-col rounded-3xl p-5 uw:p-6">
          <span className="grid size-9 place-items-center rounded-full bg-card-hover">
            <FolderKanban size={16} />
          </span>
          <div className="figure mt-auto pt-6 text-4xl leading-none">{activeProjects.length}</div>
          <div className="mt-2 text-sm font-semibold">Active projects</div>
          <p className="mt-0.5 text-xs text-muted">{overdue > 0 ? <span className="font-medium text-danger">{overdue} past deadline</span> : "None past deadline"}</p>
        </section>
        <section className="glass card-shadow flex flex-col rounded-3xl p-5 uw:p-6">
          <span className="grid size-9 place-items-center rounded-full bg-card-hover">
            <Lightbulb size={16} />
          </span>
          <div className="figure mt-auto pt-6 text-4xl leading-none">{openInbox}</div>
          <div className="mt-2 text-sm font-semibold">Ideas in the inbox</div>
          <p className="mt-0.5 text-xs text-muted">Waiting to be turned into a task or project</p>
        </section>
      </div>
        </>
      }
    >
        <Card title="Side projects" className="xl:col-span-7 uw:col-span-4 uw:row-span-2">
          <Projects
            today={today}
            keyResults={keyResults.map((k) => ({ id: k.id, title: `${k.title} (Q${k.objective.quarter})` }))}
            projects={projects.map((p) => ({ id: p.id, name: p.name, status: p.status, nextAction: p.nextAction, deadline: p.deadline, keyResultId: p.keyResultId, openTasks: p.tasks.length }))}
          />
        </Card>
        <Card title="Ideas inbox" className="xl:col-span-5 uw:col-span-8">
          <Inbox items={inbox.map((i) => ({ id: i.id, text: i.text, processed: i.processed, created: formatDay(dayKey(i.createdAt)) }))} />
        </Card>
    </WidePage>
  );
}
