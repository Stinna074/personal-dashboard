"use client";

import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { createHabit, deleteHabit, setHabitActive, updateHabit } from "@/actions/habits";

type Habit = { id: string; name: string; frequency: "daily" | "weekly"; targetPerWeek: number; active: boolean };

const input = "rounded-lg border border-line bg-card px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus:border-accent";

export function HabitManager({ habits }: { habits: Habit[] }) {
  const [name, setName] = useState("");
  const [frequency, setFrequency] = useState<"daily" | "weekly">("daily");
  const [target, setTarget] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await createHabit({ name, frequency, targetPerWeek: target });
      if (res.error) setError(res.error);
      else {
        setName("");
        setError(null);
      }
    });
  }

  return (
    <div className="space-y-5">
      <form onSubmit={add} className="flex flex-wrap items-center gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New habit, e.g. Meditate 10 min" aria-label="New habit name" className={`${input} min-w-0 flex-1`} />
        <select value={frequency} onChange={(e) => setFrequency(e.target.value as "daily" | "weekly")} className={input} aria-label="How often">
          <option value="daily">Every day</option>
          <option value="weekly">Times per week</option>
        </select>
        {frequency === "weekly" && (
          <label className="flex items-center gap-1 text-sm text-muted">
            <input type="number" min={1} max={7} value={target} onChange={(e) => setTarget(Number(e.target.value))} className={`${input} w-16`} />
            × per week
          </label>
        )}
        <button disabled={pending} className="bg-brand flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-60">
          <Plus size={16} /> Add
        </button>
      </form>
      {error && <p className="text-sm text-danger">{error}</p>}

      <ul className="divide-y divide-line">
        {habits.map((h) => (
          <li key={h.id} className={`flex flex-wrap items-center gap-3 py-2.5 ${h.active ? "" : "opacity-60"}`}>
            {editing === h.id ? (
              <EditRow habit={h} onDone={() => setEditing(null)} />
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{h.name}</div>
                  <div className="text-xs text-muted">
                    {h.frequency === "daily" ? "Every day" : `${h.targetPerWeek}× per week`}
                    {!h.active && ", archived"}
                  </div>
                </div>
                {confirmDelete === h.id ? (
                  <span className="flex items-center gap-2 text-sm">
                    Delete with all history?
                    <button onClick={() => start(() => deleteHabit(h.id))} className="rounded-lg bg-danger/15 px-2 py-1 font-medium text-danger">
                      Delete
                    </button>
                    <button onClick={() => setConfirmDelete(null)} className="text-muted hover:text-fg">
                      Cancel
                    </button>
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-muted">
                    <IconButton label="Edit" onClick={() => setEditing(h.id)}>
                      <Pencil size={16} />
                    </IconButton>
                    <IconButton label={h.active ? "Archive (keeps history)" : "Restore"} onClick={() => start(() => setHabitActive(h.id, !h.active))}>
                      {h.active ? <Archive size={16} /> : <ArchiveRestore size={16} />}
                    </IconButton>
                    <IconButton label="Delete" onClick={() => setConfirmDelete(h.id)} danger>
                      <Trash2 size={16} />
                    </IconButton>
                  </span>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function IconButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className={`rounded-lg p-2 hover:bg-card-hover ${danger ? "hover:text-danger" : "hover:text-fg"}`}>
      {children}
    </button>
  );
}

function EditRow({ habit, onDone }: { habit: Habit; onDone: () => void }) {
  const [name, setName] = useState(habit.name);
  const [frequency, setFrequency] = useState(habit.frequency);
  const [target, setTarget] = useState(habit.targetPerWeek);
  const [pending, start] = useTransition();

  function save(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      await updateHabit(habit.id, { name, frequency, targetPerWeek: frequency === "weekly" ? target : 7 });
      onDone();
    });
  }

  return (
    <form onSubmit={save} className="flex w-full flex-wrap items-center gap-2">
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={`${input} min-w-0 flex-1`} />
      <select value={frequency} onChange={(e) => setFrequency(e.target.value as "daily" | "weekly")} className={input}>
        <option value="daily">Every day</option>
        <option value="weekly">Times per week</option>
      </select>
      {frequency === "weekly" && (
        <input type="number" min={1} max={7} value={target} onChange={(e) => setTarget(Number(e.target.value))} className={`${input} w-16`} />
      )}
      <button disabled={pending} aria-label="Save" className="bg-brand rounded-lg p-2">
        <Check size={16} />
      </button>
      <button type="button" onClick={onDone} aria-label="Cancel" className="rounded-lg p-2 text-muted hover:bg-card-hover">
        <X size={16} />
      </button>
    </form>
  );
}
