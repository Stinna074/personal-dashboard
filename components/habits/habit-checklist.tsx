"use client";

import { useState, useTransition } from "react";
import { Check, Flame } from "lucide-react";
import { toggleHabit } from "@/actions/habits";

export type ChecklistHabit = {
  id: string;
  name: string;
  frequency: "daily" | "weekly";
  targetPerWeek: number;
  doneToday: boolean;
  weekCount: number;
  streak: number;
  last7: { day: string; done: boolean }[];
};

/** Daily habits: one tap to check off today. Weekly habits: progress towards the weekly target. */
export function HabitChecklist({ habits: initial, compact = false }: { habits: ChecklistHabit[]; compact?: boolean }) {
  const [habits, setHabits] = useState(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  const [, start] = useTransition();
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setHabits(initial);
  }

  function toggle(h: ChecklistHabit) {
    const done = !h.doneToday;
    setHabits((list) =>
      list.map((x) =>
        x.id === h.id
          ? {
              ...x,
              doneToday: done,
              weekCount: x.weekCount + (done ? 1 : -1),
              streak: x.frequency === "daily" ? (done ? x.streak + 1 : Math.max(x.streak - 1, 0)) : x.streak,
              last7: x.last7.map((d, i) => (i === x.last7.length - 1 ? { ...d, done } : d)),
            }
          : x,
      ),
    );
    start(async () => {
      await toggleHabit(h.id);
    });
  }

  if (habits.length === 0) return <p className="text-sm text-muted">No habits yet. Add one below.</p>;

  return (
    <ul className="space-y-2">
      {habits.map((h) => (
        <li
          key={h.id}
          className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
            h.doneToday ? "border-transparent bg-accent-soft" : "border-line bg-card-hover/40"
          }`}
        >
          <button
            onClick={() => toggle(h)}
            aria-label={h.doneToday ? `Uncheck ${h.name}` : `Check off ${h.name}`}
            className={`grid size-8 shrink-0 place-items-center rounded-full border-2 transition-all ${
              h.doneToday ? "bg-brand border-transparent shadow-md shadow-indigo-500/30" : "border-muted/50 hover:border-accent"
            }`}
          >
            {h.doneToday && <Check size={16} strokeWidth={3} />}
          </button>
          <div className="min-w-0 flex-1">
            <div className={`truncate font-medium ${h.doneToday ? "text-fg" : ""}`}>{h.name}</div>
            {h.frequency === "weekly" ? (
              <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-[var(--c2)]" style={{ width: `${Math.min(h.weekCount / h.targetPerWeek, 1) * 100}%` }} />
                </div>
                {h.weekCount}/{h.targetPerWeek} this week
              </div>
            ) : (
              !compact && (
                <div className="mt-1 flex gap-1" aria-label="Last 7 days">
                  {h.last7.map((d) => (
                    <span
                      key={d.day}
                      title={d.day.split("-").reverse().join("-")}
                      className={`size-2 rounded-full ${d.done ? "bg-[var(--c1)]" : "bg-line"}`}
                    />
                  ))}
                </div>
              )
            )}
          </div>
          {h.streak > 0 && (
            <span
              className="flex shrink-0 items-center gap-1 rounded-full bg-orange-500/15 px-2 py-0.5 text-xs font-semibold text-orange-400"
              title={h.frequency === "daily" ? `${h.streak} days in a row` : `${h.streak} weeks in a row`}
            >
              <Flame size={13} />
              {h.streak}
              {h.frequency === "weekly" ? "w" : "d"}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
