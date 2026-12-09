"use client";

import { useTransition } from "react";
import { carryOverTasks, dismissOldTasks } from "@/actions/tasks";

type OldTask = { id: string; title: string; day: string };

export function CarryOver({ tasks }: { tasks: OldTask[] }) {
  const [pending, start] = useTransition();
  return (
    <section className="rounded-xl border border-dashed border-warn bg-warn/5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">
          {tasks.length} unfinished {tasks.length === 1 ? "task" : "tasks"} from earlier days
        </p>
        <div className="flex gap-2">
          <button
            disabled={pending}
            onClick={() => start(() => carryOverTasks())}
            className="bg-brand rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-60"
          >
            Move all to today
          </button>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2">
            <span>
              {t.title} <span className="text-muted">from {t.day}</span>
            </span>
            <span className="flex shrink-0 gap-3">
              <button disabled={pending} onClick={() => start(() => carryOverTasks([t.id]))} className="min-h-8 text-accent hover:underline">
                Today
              </button>
              <button disabled={pending} onClick={() => start(() => dismissOldTasks([t.id]))} className="min-h-8 text-muted hover:text-danger">
                Drop
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
