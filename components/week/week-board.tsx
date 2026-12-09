"use client";

import { useState, useTransition } from "react";
import { Check, Plus, Repeat, Star, Trash2 } from "lucide-react";
import { addTask, deleteTask, moveTask, toggleTask } from "@/actions/tasks";

export type WeekDay = {
  day: string;
  isToday: boolean;
  isPast: boolean;
  tasks: { id: string; title: string; done: boolean; priority: boolean; repeats: boolean }[];
  planned: { id: string; title: string }[];
  events: { id: string; title: string; time: string; color: string }[];
  focusMinutes?: number;
};

function label(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  return { weekday, date: `${String(d).padStart(2, "0")}-${String(m).padStart(2, "0")}` };
}

/** Seven day columns. Drag a task onto another day to move it. */
export function WeekBoard({ days }: { days: WeekDay[] }) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [, start] = useTransition();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7 uw:gap-6">
      {days.map((d) => {
        const { weekday, date } = label(d.day);
        return (
          <section
            key={d.day}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              setOver(d.day);
            }}
            onDragLeave={() => setOver((o) => (o === d.day ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              const id = dragId;
              setDragId(null);
              setOver(null);
              if (id) start(() => moveTask(id, d.day));
            }}
            className={`glass card-shadow flex min-h-56 flex-col rounded-3xl p-4 transition-shadow ${d.isToday ? "ring-2 ring-accent" : ""} ${
              over === d.day ? "ring-2 ring-accent/60" : ""
            } ${d.isPast ? "opacity-75" : ""}`}
          >
            <header className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold">{weekday}</h2>
              <span className={`text-xs tabular-nums ${d.isToday ? "font-semibold text-accent" : "text-muted"}`}>{d.isToday ? "Today" : date}</span>
            </header>
            {!!d.focusMinutes && (
              <p className="-mt-2 mb-2 text-xs text-muted">
                Focus: {d.focusMinutes >= 60 ? `${Math.floor(d.focusMinutes / 60)}h ${d.focusMinutes % 60 ? `${d.focusMinutes % 60}m` : ""}`.trim() : `${d.focusMinutes} min`}
              </p>
            )}

            {d.events.length > 0 && (
              <ul className="mb-3 space-y-1">
                {d.events.map((e) => (
                  <li key={e.id} className="flex items-center gap-2 rounded-lg bg-card-hover px-2 py-1 text-xs">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: e.color }} />
                    <span className="shrink-0 tabular-nums text-muted">{e.time}</span>
                    <span className="truncate">{e.title}</span>
                  </li>
                ))}
              </ul>
            )}

            <ul className="flex-1 space-y-1">
              {d.tasks.map((t) => (
                <li
                  key={t.id}
                  draggable={!t.done}
                  onDragStart={() => setDragId(t.id)}
                  onDragEnd={() => setDragId(null)}
                  className="group flex items-start gap-1 rounded-lg text-sm hover:bg-card-hover"
                >
                  <button
                    onClick={() => start(() => toggleTask(t.id))}
                    aria-label={t.done ? "Mark as not done" : "Mark as done"}
                    className="grid size-8 shrink-0 place-items-center rounded-lg"
                  >
                    <span className={`grid size-4 place-items-center rounded border ${t.done ? "border-accent bg-accent text-white" : "border-line"}`}>{t.done && <Check size={11} />}</span>
                  </button>
                  <span className={`min-w-0 flex-1 break-words py-1.5 ${t.done ? "text-muted line-through" : ""}`}>
                    {t.title}
                    {t.priority && <Star size={11} className="ml-1 inline fill-current text-accent" aria-label="Top 3" />}
                    {t.repeats && <Repeat size={11} className="ml-1 inline text-muted" aria-label="Repeating" />}
                  </span>
                  <button
                    onClick={() => start(() => deleteTask(t.id))}
                    aria-label="Delete task"
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:text-fg md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
              {d.planned.map((p) => (
                <li key={p.id} className="flex items-start gap-2 px-1 py-1 text-sm text-muted" title="Repeating task, made on this day">
                  <Repeat size={13} className="mt-0.5 shrink-0" />
                  <span className="min-w-0 flex-1 break-words italic">{p.title}</span>
                </li>
              ))}
              {d.tasks.length === 0 && d.planned.length === 0 && <li className="px-1 py-1 text-xs text-muted">Nothing planned.</li>}
            </ul>

            {!d.isPast && <AddForDay day={d.day} />}
          </section>
        );
      })}
    </div>
  );
}

function AddForDay({ day }: { day: string }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-3 flex items-center gap-1 border-t border-line pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        const title = text.trim();
        if (!title) return;
        start(async () => {
          await addTask(title, { day });
          setText("");
        });
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add a task…"
        aria-label={`Add a task for ${day}`}
        className="min-w-0 flex-1 bg-transparent px-1 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent/40 placeholder:text-muted"
      />
      <button disabled={pending || !text.trim()} aria-label="Add" className="rounded-full p-1 text-muted hover:bg-card-hover hover:text-fg disabled:opacity-40">
        <Plus size={16} />
      </button>
    </form>
  );
}
