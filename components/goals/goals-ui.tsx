"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Flame, Link2, ListTodo, Pencil, Plus, Rocket, Trash2 } from "lucide-react";
import {
  addTaskForKeyResult,
  deleteGoal,
  deleteKeyResult,
  deleteObjective,
  saveGoal,
  saveKeyResult,
  saveObjective,
  setKeyResultCurrent,
  setKeyResultLinks,
} from "@/actions/goals";
import { Modal, inputClass, labelClass } from "@/components/modal";

export type KRView = {
  id: string;
  title: string;
  startValue: number;
  target: number;
  current: number;
  unit: string | null;
  source: string | null; // set = the value fills itself
  sourceLabel: string | null;
  progress: number; // 0-100
  onTrack: boolean;
  tasksDone: number;
  tasksOpen: number;
  habitCheckins: number;
  habits: string[];
  projects: { name: string; status: string }[];
  habitIds: string[];
  projectIds: string[];
  taskIds: string[];
};
export type ObjectiveView = { id: string; quarter: number; title: string; progress: number; keyResults: KRView[] };
export type GoalView = { id: string; title: string; progress: number; objectives: ObjectiveView[] };
export type LinkOptions = {
  habits: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  tasks: { id: string; title: string; day: string }[];
  sources: { value: string; label: string; group: string }[];
};

const fmt = (v: number) => v.toLocaleString("nl-NL", { maximumFractionDigits: 2 });

function Bar({ value, onTrack }: { value: number; onTrack?: boolean }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full ${onTrack === false ? "bg-warn" : "bg-brand"}`} style={{ width: `${Math.max(Math.min(value, 100), 2)}%` }} />
    </div>
  );
}

export function GoalsBoard({ goals, year, quarter, options }: { goals: GoalView[]; year: number; quarter: number | null; options: LinkOptions }) {
  const [modal, setModal] = useState<
    | { type: "goal"; goal?: GoalView }
    | { type: "objective"; goalId: string; objective?: ObjectiveView }
    | { type: "kr"; objectiveId: string; kr?: KRView }
    | { type: "links"; kr: KRView }
    | null
  >(null);
  const close = () => setModal(null);

  return (
    <div className="grid items-start gap-6 uw:grid-cols-2 uwx:grid-cols-3">
      {goals.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
          No goals for {year} yet. Start with one big goal for the year.
        </div>
      )}
      {goals.map((g) => {
        const objectives = g.objectives.filter((o) => quarter === null || o.quarter === quarter);
        return (
          <section key={g.id} className="glass card-shadow rounded-3xl p-5 uw:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl">{g.title}</h2>
                <p className="mt-1 text-sm text-muted">Your goal for {year}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-40">
                  <div className="figure mb-1 text-right text-xl">{g.progress}%</div>
                  <Bar value={g.progress} />
                </div>
                <button
                  aria-label="Edit goal"
                  onClick={() => setModal({ type: "goal", goal: g })}
                  className="rounded p-1.5 text-muted hover:bg-card-hover hover:text-fg"
                >
                  <Pencil size={15} />
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {objectives.length === 0 && <p className="text-sm text-muted">No objectives {quarter ? `in Q${quarter}` : "yet"}.</p>}
              {objectives.map((o) => (
                <div key={o.id} className="border-l-2 border-line py-1 pl-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="bg-brand rounded-full px-2.5 py-0.5 text-xs font-semibold">Q{o.quarter}</span>
                      <span className="font-semibold">{o.title}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="tabular-nums text-muted">{o.progress}%</span>
                      <button
                        aria-label="Edit objective"
                        onClick={() => setModal({ type: "objective", goalId: g.id, objective: o })}
                        className="grid size-8 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg"
                      >
                        <Pencil size={14} />
                      </button>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-3">
                    {o.keyResults.map((kr) => (
                      <KeyResultRow
                        key={kr.id}
                        kr={kr}
                        onEdit={() => setModal({ type: "kr", objectiveId: o.id, kr })}
                        onLinks={() => setModal({ type: "links", kr })}
                      />
                    ))}
                  </ul>
                  <button
                    onClick={() => setModal({ type: "kr", objectiveId: o.id })}
                    className="mt-2 flex min-h-8 items-center gap-1 text-xs text-accent hover:underline"
                  >
                    <Plus size={13} /> Key result
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => setModal({ type: "objective", goalId: g.id })}
              className="mt-4 flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:bg-card-hover hover:text-fg"
            >
              <Plus size={15} /> Objective
            </button>
          </section>
        );
      })}
      <button onClick={() => setModal({ type: "goal" })} className="bg-brand flex w-fit items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium">
        <Plus size={16} /> New goal for {year}
      </button>

      {modal?.type === "goal" && <GoalForm year={year} goal={modal.goal} onClose={close} />}
      {modal?.type === "objective" && <ObjectiveForm goalId={modal.goalId} objective={modal.objective} defaultQuarter={quarter ?? 1} onClose={close} />}
      {modal?.type === "kr" && <KeyResultForm objectiveId={modal.objectiveId} kr={modal.kr} sources={options.sources} onClose={close} />}
      {modal?.type === "links" && <LinksForm kr={modal.kr} options={options} onClose={close} />}
    </div>
  );
}

function KeyResultRow({ kr, onEdit, onLinks }: { kr: KRView; onEdit: () => void; onLinks: () => void }) {
  const router = useRouter();
  const [value, setValue] = useState(fmt(kr.current));
  const [, start] = useTransition();
  const save = () => {
    if (value === fmt(kr.current)) return;
    start(async () => {
      await setKeyResultCurrent(kr.id, value.replace(/\./g, ""));
      router.refresh();
    });
  };
  const hasLinks = kr.tasksDone + kr.tasksOpen + kr.habits.length + kr.projects.length > 0;
  return (
    <li>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="min-w-0 flex-1">{kr.title}</span>
        <span className="flex items-center gap-1.5 tabular-nums">
          {kr.source ? (
            <span className="flex items-center gap-1.5" title={`Fills itself: ${kr.sourceLabel ?? "linked data"}`}>
              <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-xs font-medium text-accent">Auto</span>
              <span className="font-medium">{fmt(kr.current)}</span>
            </span>
          ) : (
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onBlur={save}
              onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
              aria-label={`Current value of ${kr.title}`}
              className="w-20 rounded-md border border-line bg-card px-2 py-0.5 text-right outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus:border-accent"
            />
          )}
          <span className="text-muted">
            / {fmt(kr.target)} {kr.unit}
          </span>
          <span className={`ml-1 w-12 text-right font-semibold ${kr.onTrack ? "" : "text-warn"}`}>{kr.progress}%</span>
          <button
            aria-label="Linked work"
            title="Link tasks, habits and projects"
            onClick={onLinks}
            className="grid size-8 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg"
          >
            <Link2 size={14} />
          </button>
          <button aria-label="Edit key result" onClick={onEdit} className="grid size-8 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg">
            <Pencil size={13} />
          </button>
        </span>
      </div>
      <div className="mt-1.5">
        <Bar value={kr.progress} onTrack={kr.onTrack} />
      </div>
      {hasLinks && (
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {kr.tasksDone + kr.tasksOpen > 0 && (
            <span className="flex items-center gap-1">
              <ListTodo size={12} /> {kr.tasksDone} tasks done{kr.tasksOpen ? `, ${kr.tasksOpen} open` : ""}
            </span>
          )}
          {kr.habits.length > 0 && (
            <span className="flex items-center gap-1" title={kr.habits.join(", ")}>
              <Flame size={12} /> {kr.habitCheckins} check-ins this quarter ({kr.habits.join(", ")})
            </span>
          )}
          {kr.projects.map((p) => (
            <span key={p.name} className="flex items-center gap-1">
              <Rocket size={12} /> {p.name}, {p.status}
            </span>
          ))}
        </div>
      )}
      {kr.source && kr.sourceLabel && <div className="mt-1 text-[11px] text-muted">Fills itself from: {kr.sourceLabel}</div>}
      {!kr.onTrack && <div className="mt-1 text-[11px] text-warn">Behind schedule for this point in the quarter</div>}
    </li>
  );
}

function Footer({ onDelete, pending, deleteLabel }: { onDelete?: () => void; pending: boolean; deleteLabel?: string }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex items-center justify-between pt-2">
      {onDelete ? (
        confirm ? (
          <span className="text-sm">
            {deleteLabel ?? "Delete?"}{" "}
            <button type="button" onClick={onDelete} className="font-medium text-danger">
              Delete
            </button>{" "}
            <button type="button" onClick={() => setConfirm(false)} className="text-muted">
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
  );
}

function useSubmit(onClose: () => void) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string } | void>) =>
    start(async () => {
      const res = await fn();
      if (res && "error" in res && res.error) setError(res.error);
      else {
        router.refresh();
        onClose();
      }
    });
  return { error, pending, run };
}

function GoalForm({ year, goal, onClose }: { year: number; goal?: GoalView; onClose: () => void }) {
  const [title, setTitle] = useState(goal?.title ?? "");
  const { error, pending, run } = useSubmit(onClose);
  return (
    <Modal title={goal ? "Edit goal" : `New goal for ${year}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveGoal({ id: goal?.id, year, title }));
        }}
        className="space-y-3"
      >
        <label className={labelClass}>
          Goal
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Become a consistently profitable funded trader"
            className={`${inputClass} mt-1`}
          />
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <Footer pending={pending} onDelete={goal ? () => run(() => deleteGoal(goal.id)) : undefined} deleteLabel="Delete goal with all objectives?" />
      </form>
    </Modal>
  );
}

function ObjectiveForm({
  goalId,
  objective,
  defaultQuarter,
  onClose,
}: {
  goalId: string;
  objective?: ObjectiveView;
  defaultQuarter: number;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(objective?.title ?? "");
  const [quarter, setQuarter] = useState(objective?.quarter ?? defaultQuarter);
  const { error, pending, run } = useSubmit(onClose);
  return (
    <Modal title={objective ? "Edit objective" : "New objective"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveObjective({ id: objective?.id, goalId, quarter, title }));
        }}
        className="space-y-3"
      >
        <label className={labelClass}>
          Objective
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Run a half marathon"
            className={`${inputClass} mt-1`}
          />
        </label>
        <div>
          <div className={labelClass}>Quarter</div>
          <div className="mt-1 flex gap-1.5">
            {[1, 2, 3, 4].map((q) => (
              <button
                type="button"
                key={q}
                onClick={() => setQuarter(q)}
                className={`rounded-lg px-3 py-1.5 text-sm ${quarter === q ? "bg-brand font-medium" : "border border-line text-muted"}`}
              >
                Q{q}
              </button>
            ))}
          </div>
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <Footer
          pending={pending}
          onDelete={objective ? () => run(() => deleteObjective(objective.id)) : undefined}
          deleteLabel="Delete objective and its key results?"
        />
      </form>
    </Modal>
  );
}

function KeyResultForm({
  objectiveId,
  kr,
  sources,
  onClose,
}: {
  objectiveId: string;
  kr?: KRView;
  sources: LinkOptions["sources"];
  onClose: () => void;
}) {
  const [f, setF] = useState({
    source: kr?.source ?? "",
    title: kr?.title ?? "",
    startValue: kr ? fmt(kr.startValue) : "0",
    target: kr ? fmt(kr.target) : "",
    current: kr ? fmt(kr.current) : "",
    unit: kr?.unit ?? "",
  });
  const { error, pending, run } = useSubmit(onClose);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title={kr ? "Edit key result" : "New key result"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveKeyResult({ id: kr?.id, objectiveId, ...f }));
        }}
        className="grid grid-cols-2 gap-3"
      >
        <label className={`${labelClass} col-span-2`}>
          Key result (measurable)
          <input
            autoFocus
            value={f.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Trading days without breaking a rule"
            className={`${inputClass} mt-1`}
          />
        </label>
        <label className={labelClass}>
          Start value
          <input inputMode="decimal" value={f.startValue} onChange={(e) => set("startValue", e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Target
          <input inputMode="decimal" value={f.target} onChange={(e) => set("target", e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className={`${labelClass} col-span-2`}>
          Fills itself from
          <select value={f.source} onChange={(e) => set("source", e.target.value)} className={`${inputClass} mt-1`}>
            <option value="">Nothing, I type the number myself</option>
            {[...new Set(sources.map((o) => o.group))].map((g) => (
              <optgroup key={g} label={g}>
                {sources
                  .filter((o) => o.group === g)
                  .map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        {!f.source && (
        <label className={labelClass}>
          Current value
          <input
            inputMode="decimal"
            value={f.current}
            onChange={(e) => set("current", e.target.value)}
            placeholder="= start"
            className={`${inputClass} mt-1`}
          />
        </label>
        )}
        <label className={labelClass}>
          Unit
          <input value={f.unit} onChange={(e) => set("unit", e.target.value)} placeholder="days, €, videos…" className={`${inputClass} mt-1`} />
        </label>
        {error && <p className="col-span-2 text-sm text-danger">{error}</p>}
        <div className="col-span-2">
          <Footer pending={pending} onDelete={kr ? () => run(() => deleteKeyResult(kr.id)) : undefined} />
        </div>
      </form>
    </Modal>
  );
}

function LinksForm({ kr, options, onClose }: { kr: KRView; options: LinkOptions; onClose: () => void }) {
  const [habitIds, setHabitIds] = useState(kr.habitIds);
  const [projectIds, setProjectIds] = useState(kr.projectIds);
  const [taskIds, setTaskIds] = useState(kr.taskIds);
  const [newTask, setNewTask] = useState("");
  const { error, pending, run } = useSubmit(onClose);
  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <Modal title={`Linked work for ${kr.title}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await setKeyResultLinks(kr.id, { habitIds, projectIds, taskIds });
            if (newTask.trim()) await addTaskForKeyResult(kr.id, newTask);
          });
        }}
        className="space-y-4"
      >
        <p className="text-sm text-muted">Pick the habits, projects and tasks that move this key result. Their progress shows up under it.</p>
        <Group
          title="Habits"
          items={options.habits.map((h) => ({ id: h.id, label: h.name }))}
          selected={habitIds}
          onToggle={(id) => toggle(habitIds, setHabitIds, id)}
        />
        <Group
          title="Projects"
          items={options.projects.map((p) => ({ id: p.id, label: p.name }))}
          selected={projectIds}
          onToggle={(id) => toggle(projectIds, setProjectIds, id)}
        />
        <Group
          title="Open tasks"
          items={options.tasks.map((t) => ({ id: t.id, label: `${t.title} (${t.day.split("-").reverse().join("-")})` }))}
          selected={taskIds}
          onToggle={(id) => toggle(taskIds, setTaskIds, id)}
        />
        <label className={labelClass}>
          New task for today that counts towards this
          <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="Optional" className={`${inputClass} mt-1`} />
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <Footer pending={pending} />
      </form>
    </Modal>
  );
}

function Group({
  title,
  items,
  selected,
  onToggle,
}: {
  title: string;
  items: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div>
      <div className={labelClass}>{title}</div>
      {items.length === 0 ? (
        <p className="mt-1 text-xs text-muted">Nothing to link yet.</p>
      ) : (
        <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto">
          {items.map((i) => (
            <li key={i.id}>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={selected.includes(i.id)} onChange={() => onToggle(i.id)} /> {i.label}
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
