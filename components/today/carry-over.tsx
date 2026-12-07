"use client";

import { useTransition } from "react";
import { carryOverTasks, dismissOldTasks } from "@/actions/tasks";

type OldTask = { id: string; title: string; day: string };

export function CarryOver({ tasks }: { tasks: OldTask[] }) {
  const [pending, start] = useTransition();
  return (
    <section className="rounded-2xl border border-warn/40 bg-warn/10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">
          {tasks.length} unfinished {tasks.length === 1 ? "task" : "tasks"} from earlier days
        </p>
        <div className="flex gap-2">
          <button
            disabled={pending}
            onClick={() => start(() => carryOverTasks())}
            className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60 dark:text-bg"
          >
            Move all to today
          </button>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-2">
            <span>
              {t.title} <span className="text-muted">· {t.day}</span>
            </span>
            <span className="flex shrink-0 gap-3">
              <button disabled={pending} onClick={() => start(() => carryOverTasks([t.id]))} className="text-accent hover:underline">
                Today
              </button>
              <button disabled={pending} onClick={() => start(() => dismissOldTasks([t.id]))} className="text-muted hover:text-danger">
                Drop
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
