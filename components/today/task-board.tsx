"use client";

import { useState, useTransition } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, GripVertical, Plus, Star, Trash2 } from "lucide-react";
import { addTask, deleteTask, renameTask, reorderTasks, togglePriority, toggleTask } from "@/actions/tasks";
import { Card } from "@/components/ui";
import { Donut } from "@/components/charts/donut";

export type TaskItem = {
  id: string;
  title: string;
  done: boolean;
  isPriority: boolean;
  timesCarried: number;
  keyResult?: string | null;
};

export function TaskBoard({ tasks: initial }: { tasks: TaskItem[] }) {
  const [tasks, setTasks] = useState(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [, start] = useTransition();
  // When the server sends fresh data (after saving), show that instead of the local copy.
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setTasks(initial);
  }

  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);
  const priorities = tasks.filter((t) => t.isPriority);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function patch(id: string, change: Partial<TaskItem>) {
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, ...change } : t)));
  }

  function onToggle(t: TaskItem) {
    patch(t.id, { done: !t.done });
    start(() => toggleTask(t.id));
  }

  function onStar(t: TaskItem) {
    setMessage(null);
    if (!t.isPriority && priorities.length >= 3) {
      setMessage("You already have 3 priorities. Unstar one first.");
      return;
    }
    patch(t.id, { isPriority: !t.isPriority });
    start(async () => {
      const res = await togglePriority(t.id);
      if (res?.error) setMessage(res.error);
    });
  }

  function onDelete(t: TaskItem) {
    setTasks((list) => list.filter((x) => x.id !== t.id));
    start(() => deleteTask(t.id));
  }

  function onRename(t: TaskItem, title: string) {
    if (!title.trim() || title === t.title) return;
    patch(t.id, { title });
    start(() => renameTask(t.id, title));
  }

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = open.findIndex((t) => t.id === e.active.id);
    const to = open.findIndex((t) => t.id === e.over!.id);
    const reordered = arrayMove(open, from, to);
    setTasks([...reordered, ...done]);
    start(() => reorderTasks([...reordered, ...done].map((t) => t.id)));
  }

  const doneCount = done.length;
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const slices = [
    { label: "Priorities done", value: done.filter((t) => t.isPriority).length, color: "var(--c1)" },
    { label: "Others done", value: done.filter((t) => !t.isPriority).length, color: "var(--c2)" },
    { label: "Still open", value: open.length, color: "var(--c3)" },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-2">
        <Card title="Today's tasks">
          <Donut slices={slices} centerValue={`${percent}%`} centerLabel="of today's tasks done" stacked />
        </Card>

        <Card title="Top 3 priorities">
          {priorities.length === 0 ? (
            <p className="text-sm text-muted">Star up to 3 tasks to make them today&apos;s priorities.</p>
          ) : (
            <ol className="space-y-3">
              {priorities.map((t, i) => (
                <li key={t.id} className="flex items-center gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                  <span className="figure w-6 shrink-0 text-3xl italic leading-none text-accent">{i + 1}</span>
                  <span className={`flex-1 ${t.done ? "text-muted line-through" : "font-medium"}`}>{t.title}</span>
                  <CheckButton done={t.done} onClick={() => onToggle(t)} />
                </li>
              ))}
            </ol>
          )}
          {message && <p className="mt-3 text-sm text-warn">{message}</p>}
        </Card>
      </div>

      <div className="lg:col-span-3">
        <Card
          title="To-do list"
          action={<span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">{open.length} open</span>}
        >
          <AddTaskForm onAdded={(msg) => setMessage(msg)} />
          <DndContext id="today-tasks" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={open.map((t) => t.id)} strategy={verticalListSortingStrategy}>
              <ul className="mt-3 divide-y divide-line">
                {open.map((t) => (
                  <SortableTask
                    key={t.id}
                    task={t}
                    onToggle={() => onToggle(t)}
                    onStar={() => onStar(t)}
                    onDelete={() => onDelete(t)}
                    onRename={(title) => onRename(t, title)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          {open.length === 0 && <p className="mt-3 text-sm text-muted">Nothing open. Add a task above or press Ctrl/⌘+K.</p>}

          {done.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm text-muted">Completed ({done.length})</summary>
              <ul className="mt-2 space-y-1">
                {done.map((t) => (
                  <li key={t.id} className="group flex items-center gap-3 py-1">
                    <CheckButton done onClick={() => onToggle(t)} />
                    <span className="flex-1 text-muted line-through">{t.title}</span>
                    <button
                      aria-label="Delete task"
                      onClick={() => onDelete(t)}
                      className="text-muted opacity-0 hover:text-danger group-hover:opacity-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>
      </div>
    </div>
  );
}

function CheckButton({ done, onClick }: { done: boolean; onClick: () => void }) {
  return (
    <button
      aria-label={done ? "Mark as not done" : "Mark as done"}
      onClick={onClick}
      className={`grid size-5 shrink-0 place-items-center rounded-md border transition-colors ${
        done ? "bg-brand border-transparent" : "border-muted/60 hover:border-accent"
      }`}
    >
      {done && <Check size={14} strokeWidth={3} />}
    </button>
  );
}

function SortableTask({
  task,
  onToggle,
  onStar,
  onDelete,
  onRename,
}: {
  task: TaskItem;
  onToggle: () => void;
  onStar: () => void;
  onDelete: () => void;
  onRename: (title: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const [editing, setEditing] = useState(false);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group flex items-center gap-2 bg-card py-2 ${isDragging ? "relative z-10 rounded-lg shadow-lg" : ""}`}
    >
      <button
        aria-label="Drag to reorder"
        className="cursor-grab touch-none text-muted/50 hover:text-muted active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={16} />
      </button>
      <CheckButton done={false} onClick={onToggle} />
      {editing ? (
        <input
          autoFocus
          defaultValue={task.title}
          onBlur={(e) => {
            onRename(e.target.value);
            setEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur();
            if (e.key === "Escape") setEditing(false);
          }}
          className="flex-1 rounded border border-line bg-card px-2 py-0.5 outline-none focus:border-accent"
        />
      ) : (
        <span className="flex-1 cursor-text" onDoubleClick={() => setEditing(true)} title="Double-click to edit">
          {task.title}
          {task.keyResult && (
            <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 text-xs text-accent" title="Counts towards this key result">
              🎯 {task.keyResult}
            </span>
          )}
          {task.timesCarried > 0 && (
            <span className="ml-2 rounded bg-warn/15 px-1.5 py-0.5 text-xs text-warn" title="Times moved from an earlier day">
              carried {task.timesCarried}×
            </span>
          )}
        </span>
      )}
      <button
        aria-label={task.isPriority ? "Remove from top 3" : "Add to top 3"}
        onClick={onStar}
        className={task.isPriority ? "text-warn" : "text-muted/50 hover:text-warn"}
      >
        <Star size={18} fill={task.isPriority ? "currentColor" : "none"} />
      </button>
      <button
        aria-label="Delete task"
        onClick={onDelete}
        className="text-muted opacity-100 hover:text-danger md:opacity-0 md:group-hover:opacity-100"
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}

function AddTaskForm({ onAdded }: { onAdded: (message: string | null) => void }) {
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const value = title;
    setTitle("");
    start(async () => {
      await addTask(value);
      onAdded(null);
    });
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task…"
        className="flex-1 rounded-lg border border-line bg-card px-3 py-2 outline-none focus:border-accent"
      />
      <button disabled={pending} aria-label="Add task" className="grid place-items-center bg-brand rounded-xl px-3 disabled:opacity-60">
        <Plus size={18} />
      </button>
    </form>
  );
}
