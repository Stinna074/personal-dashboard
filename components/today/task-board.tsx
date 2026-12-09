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
import { Check, GripVertical, Plus, Star, Target, Timer, Trash2 } from "lucide-react";
import { addTask, deleteTask, renameTask, reorderTasks, togglePriority, toggleTask } from "@/actions/tasks";
import { Card } from "@/components/ui";

export type TaskItem = {
  id: string;
  title: string;
  done: boolean;
  isPriority: boolean;
  timesCarried: number;
  keyResult?: string | null;
  repeats?: boolean;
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

  // Top 3 stay pinned at the top (open or done). Everything else is one sortable list.
  const others = open.filter((t) => !t.isPriority);
  const doneOthers = done.filter((t) => !t.isPriority);

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = others.findIndex((t) => t.id === e.active.id);
    const to = others.findIndex((t) => t.id === e.over!.id);
    if (from < 0 || to < 0) return;
    const reordered = arrayMove(others, from, to);
    const next = [...priorities, ...reordered, ...doneOthers];
    setTasks(next);
    start(() => reorderTasks(next.map((t) => t.id)));
  }

  return (
    <Card
      title="Today's tasks"
      action={<span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">{open.length} open</span>}
    >
      <AddTaskForm onAdded={(msg) => setMessage(msg)} />
      {message && <p className="mt-2 text-sm text-warn">{message}</p>}

      <div className="mt-4">
        <div className="label-text mb-1 text-muted">Top 3</div>
        {priorities.length === 0 ? (
          <p className="py-2 text-sm text-muted">Star up to 3 tasks below to pin them here as today&apos;s priorities.</p>
        ) : (
          <ol className="divide-y divide-line">
            {priorities.map((t, i) => (
              <li key={t.id} className="group flex items-center gap-2 py-1.5">
                <span className="figure w-5 shrink-0 text-2xl italic leading-none text-accent">{i + 1}</span>
                <CheckButton done={t.done} onClick={() => onToggle(t)} />
                <span className={`min-w-0 flex-1 break-words ${t.done ? "text-muted line-through" : "font-medium"}`}>
                  {t.title}
                  <TaskTags task={t} />
                </span>
                {!t.done && <FocusButton task={t} />}
                <button aria-label="Remove from top 3" onClick={() => onStar(t)} className="grid size-9 shrink-0 place-items-center rounded-full text-warn hover:bg-card-hover">
                  <Star size={18} fill="currentColor" />
                </button>
                <button
                  aria-label="Delete task"
                  onClick={() => onDelete(t)}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted opacity-100 hover:bg-card-hover hover:text-danger md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="mt-4">
        <div className="label-text mb-1 text-muted">Other tasks</div>
        <DndContext id="today-tasks" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={others.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            <ul className="divide-y divide-line">
              {others.map((t) => (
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
        {others.length === 0 && <p className="py-2 text-sm text-muted">Nothing else open. Add a task above or press Ctrl/⌘+K.</p>}
      </div>

      {doneOthers.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-muted">Completed ({doneOthers.length})</summary>
          <ul className="mt-2 space-y-1">
            {doneOthers.map((t) => (
              <li key={t.id} className="group flex items-center gap-2">
                <CheckButton done onClick={() => onToggle(t)} />
                <span className="flex-1 text-muted line-through">{t.title}</span>
                <button
                  aria-label="Delete task"
                  onClick={() => onDelete(t)}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-danger md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

function TaskTags({ task }: { task: TaskItem }) {
  return (
    <>
      {task.keyResult && (
        <span className="ml-2 inline-flex items-center gap-1 rounded bg-accent-soft px-1.5 py-0.5 align-middle text-xs text-accent" title="Counts towards this key result">
          <Target size={12} /> {task.keyResult}
        </span>
      )}
      {task.repeats && (
        <span className="ml-2 rounded bg-card-hover px-1.5 py-0.5 text-xs text-muted" title="Repeating task">
          ↻ repeats
        </span>
      )}
      {task.timesCarried > 0 && (
        <span className="ml-2 rounded bg-warn/15 px-1.5 py-0.5 text-xs text-warn" title="Times moved from an earlier day">
          carried {task.timesCarried}×
        </span>
      )}
    </>
  );
}

function CheckButton({ done, onClick }: { done: boolean; onClick: () => void }) {
  return (
    <button aria-label={done ? "Mark as not done" : "Mark as done"} onClick={onClick} className="group/check grid size-9 shrink-0 place-items-center rounded-full">
      <span
        className={`grid size-5 place-items-center rounded-md border transition-colors ${
          done ? "bg-brand border-transparent" : "border-muted/60 group-hover/check:border-accent"
        }`}
      >
        {done && <Check size={14} strokeWidth={3} />}
      </span>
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
      className={`group flex items-center gap-1 bg-card py-0.5 ${isDragging ? "relative z-10 rounded-lg shadow-lg" : ""}`}
    >
      <button
        aria-label="Drag to reorder"
        className="grid h-9 w-6 shrink-0 cursor-grab touch-none place-items-center text-muted/50 hover:text-muted active:cursor-grabbing"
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
          className="flex-1 rounded border border-line bg-card px-2 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus:border-accent"
        />
      ) : (
        <span className="min-w-0 flex-1 cursor-text break-words" onDoubleClick={() => setEditing(true)} title="Double-click to edit">
          {task.title}
          <TaskTags task={task} />
        </span>
      )}
      <FocusButton task={task} />
      <button
        aria-label={task.isPriority ? "Remove from top 3" : "Add to top 3"}
        onClick={onStar}
        className={`grid size-9 shrink-0 place-items-center rounded-full hover:bg-card-hover ${task.isPriority ? "text-warn" : "text-muted/50 hover:text-warn"}`}
      >
        <Star size={18} fill={task.isPriority ? "currentColor" : "none"} />
      </button>
      <button
        aria-label="Delete task"
        onClick={onDelete}
        className="grid size-9 shrink-0 place-items-center rounded-full text-muted opacity-100 hover:bg-card-hover hover:text-danger md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}

/** Starts a focus block on this task (the timer itself lives in the page frame). */
function FocusButton({ task }: { task: TaskItem }) {
  return (
    <button
      aria-label={`Start a focus block on ${task.title}`}
      title="Focus on this task"
      onClick={() => window.dispatchEvent(new CustomEvent("start-focus", { detail: { taskId: task.id, title: task.title } }))}
      className="grid size-9 shrink-0 place-items-center rounded-full text-muted/60 hover:bg-card-hover hover:text-accent md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
    >
      <Timer size={16} />
    </button>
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
        aria-label="New task for today"
        className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus:border-accent"
      />
      <button disabled={pending} aria-label="Add task" className="grid place-items-center bg-brand rounded-xl px-3 disabled:opacity-60">
        <Plus size={18} />
      </button>
    </form>
  );
}
