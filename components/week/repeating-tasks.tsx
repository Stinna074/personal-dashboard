"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteRecurringTask, saveRecurringTask } from "@/actions/tasks";
import { DateInput } from "@/components/date-input";
import { inputClass, labelClass } from "@/components/modal";
import { pillPrimary, pillSecondary } from "@/components/ui";

type Rule = { id: string; title: string; rule: string; label: string; startDay: string };
type Kind = "daily" | "weekdays" | "weekly" | "monthly";

// Monday first, values are JavaScript weekdays (0 = Sunday).
const DAYS = [
  { v: 1, l: "Mon" },
  { v: 2, l: "Tue" },
  { v: 3, l: "Wed" },
  { v: 4, l: "Thu" },
  { v: 5, l: "Fri" },
  { v: 6, l: "Sat" },
  { v: 0, l: "Sun" },
];

function parse(rule: string): { kind: Kind; days: number[]; monthDay: number } {
  if (rule.startsWith("weekly:")) return { kind: "weekly", days: rule.slice(7).split(",").map(Number), monthDay: 1 };
  if (rule.startsWith("monthly:")) return { kind: "monthly", days: [1], monthDay: Number(rule.slice(8)) };
  return { kind: rule === "weekdays" ? "weekdays" : "daily", days: [1], monthDay: 1 };
}

export function RepeatingTasks({ rules, today }: { rules: Rule[]; today: string }) {
  const [editing, setEditing] = useState<Rule | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [, start] = useTransition();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        {rules.length === 0 ? (
          <p className="text-sm text-muted">No repeating tasks yet. For example: &quot;Weekly review&quot; every Sunday, or &quot;Pay rent&quot; on the 1st.</p>
        ) : (
          <ul className="divide-y divide-line">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{r.title}</div>
                  <div className="text-xs text-muted">{r.label}</div>
                </div>
                <button onClick={() => { setEditing(r); setFormKey((k) => k + 1); }} aria-label={`Edit ${r.title}`} className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
                  <Pencil size={14} />
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Stop repeating "${r.title}"? Tasks already made stay.`)) start(() => deleteRecurringTask(r.id));
                  }}
                  aria-label={`Delete ${r.title}`}
                  className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <RuleForm
        key={formKey}
        initial={editing}
        today={today}
        onDone={() => {
          setEditing(null);
          setFormKey((k) => k + 1);
        }}
      />
    </div>
  );
}

function RuleForm({ initial, today, onDone }: { initial: Rule | null; today: string; onDone: () => void }) {
  const parsed = parse(initial?.rule ?? "daily");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [kind, setKind] = useState<Kind>(parsed.kind);
  const [days, setDays] = useState<number[]>(parsed.days);
  const [monthDay, setMonthDay] = useState(parsed.monthDay);
  const [startDay, setStartDay] = useState(initial?.startDay ?? today);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const rule =
    kind === "weekly" ? `weekly:${[...days].sort().join(",")}` : kind === "monthly" ? `monthly:${monthDay}` : kind;

  return (
    <form
      className="space-y-3 rounded-2xl border border-line p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await saveRecurringTask({ id: initial?.id, title, rule, startDay });
          if (res?.error) setError(res.error);
          else onDone();
        });
      }}
    >
      <h3 className="text-sm font-semibold">{initial ? "Edit repeating task" : "New repeating task"}</h3>
      <label className="block">
        <span className={labelClass}>Task</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekly review" className={`${inputClass} mt-1`} />
      </label>
      <div>
        <span className={labelClass}>Repeats</span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {(
            [
              ["daily", "Every day"],
              ["weekdays", "Weekdays"],
              ["weekly", "On certain days"],
              ["monthly", "Monthly"],
            ] as [Kind, string][]
          ).map(([k, l]) => (
            <button
              type="button"
              key={k}
              onClick={() => setKind(k)}
              className={`rounded-full border px-3 py-1 text-xs ${kind === k ? "bg-brand border-transparent" : "border-line text-muted hover:text-fg"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      {kind === "weekly" && (
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((d) => {
            const on = days.includes(d.v);
            return (
              <button
                type="button"
                key={d.v}
                aria-pressed={on}
                onClick={() => setDays(on ? days.filter((x) => x !== d.v) : [...days, d.v])}
                className={`w-11 rounded-full border py-1 text-xs ${on ? "bg-brand border-transparent" : "border-line text-muted hover:text-fg"}`}
              >
                {d.l}
              </button>
            );
          })}
        </div>
      )}
      {kind === "monthly" && (
        <label className="block">
          <span className={labelClass}>Day of the month</span>
          <select value={monthDay} onChange={(e) => setMonthDay(Number(e.target.value))} className={`${inputClass} mt-1`}>
            {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value={31}>Last day of the month</option>
          </select>
        </label>
      )}
      <label className="block">
        <span className={labelClass}>Starts on</span>
        <div className="mt-1">
          <DateInput value={startDay} onChange={setStartDay} />
        </div>
      </label>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button disabled={pending || (kind === "weekly" && days.length === 0)} className={pillPrimary}>
          {initial ? "Save" : "Add repeating task"}
        </button>
        {initial && (
          <button type="button" onClick={onDone} className={pillSecondary}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
