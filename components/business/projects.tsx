"use client";

import { DateInput } from "@/components/date-input";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { deleteProject, saveProject } from "@/actions/business";
import { Modal, inputClass, labelClass } from "@/components/modal";

export type ProjectView = {
  id: string;
  name: string;
  status: string;
  nextAction: string | null;
  deadline: string | null;
  keyResultId: string | null;
  openTasks: number;
};
type KR = { id: string; title: string };

const STATUS: Record<string, { label: string; cls: string }> = {
  idea: { label: "Idea", cls: "bg-accent/15 text-accent" },
  active: { label: "Active", cls: "bg-good/15 text-good" },
  paused: { label: "Paused", cls: "bg-warn/15 text-warn" },
  done: { label: "Done", cls: "bg-muted/20 text-muted" },
};
const dmy = (d: string) => d.split("-").reverse().join("-");

export function Projects({ projects, keyResults, today }: { projects: ProjectView[]; keyResults: KR[]; today: string }) {
  const [editing, setEditing] = useState<ProjectView | "new" | null>(null);
  const [showDone, setShowDone] = useState(false);
  const list = projects.filter((p) => showDone || p.status !== "done");
  const doneCount = projects.filter((p) => p.status === "done").length;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        {doneCount > 0 ? (
          <label className="flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show done ({doneCount})
          </label>
        ) : (
          <span />
        )}
        <button onClick={() => setEditing("new")} className="bg-brand flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium">
          <Plus size={15} /> New project
        </button>
      </div>
      {list.length === 0 && <p className="py-4 text-sm text-muted">No projects yet.</p>}
      <div className="grid gap-3 md:grid-cols-2 uw:grid-cols-1 uwx:grid-cols-2">
        {list.map((p) => {
          const overdue = p.deadline && p.deadline < today && p.status !== "done";
          const kr = keyResults.find((k) => k.id === p.keyResultId);
          return (
            <div key={p.id} className="border-l-2 border-line py-1 pl-4">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold">{p.name}</div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[p.status]?.cls ?? ""}`}>{STATUS[p.status]?.label ?? p.status}</span>
              </div>
              <div className="mt-2 text-sm">
                <span className="text-muted">Next: </span>
                {p.nextAction ?? <span className="text-muted">no next action set</span>}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
                {p.deadline && (
                  <span className={`flex items-center gap-1 ${overdue ? "font-medium text-danger" : ""}`}>
                    <CalendarDays size={13} /> {overdue ? "Overdue, " : ""}
                    {dmy(p.deadline)}
                  </span>
                )}
                {kr && (
                  <span className="flex items-center gap-1" title="Linked key result">
                    <Target size={13} /> {kr.title}
                  </span>
                )}
                {p.openTasks > 0 && <span>{p.openTasks} open tasks</span>}
                <button aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)} className="-my-1 ml-auto grid size-8 place-items-center rounded-full hover:bg-card-hover hover:text-fg">
                  <Pencil size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {editing && <ProjectForm project={editing === "new" ? undefined : editing} keyResults={keyResults} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ProjectForm({ project, keyResults, onClose }: { project?: ProjectView; keyResults: KR[]; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({
    name: project?.name ?? "",
    status: project?.status ?? "active",
    nextAction: project?.nextAction ?? "",
    deadline: project?.deadline ?? "",
    keyResultId: project?.keyResultId ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title={project ? "Edit project" : "New project"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveProject({ id: project?.id, ...f });
            if (res.error) setError(res.error);
            else {
              router.refresh();
              onClose();
            }
          });
        }}
        className="space-y-3"
      >
        <label className={labelClass}>
          Name
          <input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={labelClass}>
            Status
            <select value={f.status} onChange={(e) => set("status", e.target.value)} className={`${inputClass} mt-1`}>
              {Object.entries(STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Deadline
            <DateInput value={f.deadline} onChange={(v) => set("deadline", v)} className={`${inputClass} mt-1`} />
          </label>
        </div>
        <label className={labelClass}>
          Next action
          <input value={f.nextAction} onChange={(e) => set("nextAction", e.target.value)} placeholder="The very next physical step" className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Counts towards key result
          <select value={f.keyResultId} onChange={(e) => set("keyResultId", e.target.value)} className={`${inputClass} mt-1`}>
            <option value="">None</option>
            {keyResults.map((k) => (
              <option key={k.id} value={k.id}>
                {k.title}
              </option>
            ))}
          </select>
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex items-center justify-between pt-2">
          {project ? (
            confirm ? (
              <span className="text-sm">
                Delete?{" "}
                <button type="button" className="font-medium text-danger" onClick={() => start(async () => { await deleteProject(project.id); router.refresh(); onClose(); })}>
                  Delete
                </button>{" "}
                <button type="button" className="text-muted" onClick={() => setConfirm(false)}>
                  Cancel
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirm(true)} className="flex items-center gap-1 text-sm text-muted hover:text-danger">
                <Trash2 size={15} /> Delete
              </button>
            )
          ) : (
            <span />
          )}
          <button disabled={pending} className="bg-brand rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-60">
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}
