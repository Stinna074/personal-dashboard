"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addTask } from "@/actions/tasks";

// Quick add, opened with Ctrl+K (Windows) or Cmd+K (Mac).
// Ideas and trades are added here in later build phases.
type Kind = "task";

export function QuickAdd() {
  const [open, setOpen] = useState(false);
  const [kind] = useState<Kind>("task");
  const [text, setText] = useState("");
  const [priority, setPriority] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        setStatus(null);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    start(async () => {
      if (kind === "task") {
        const res = await addTask(text, { priority });
        setStatus(res.priorityFull ? "Added, but your top 3 is full, so it is a normal task." : "Task added.");
      }
      setText("");
      setPriority(false);
      router.refresh();
    });
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[15vh]" onClick={() => setOpen(false)}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-line bg-card p-4 shadow-2xl"
      >
        <div className="mb-3 flex gap-2 text-sm">
          <span className="rounded-lg bg-accent-soft px-2.5 py-1 font-medium text-accent">Task</span>
          <span className="rounded-lg px-2.5 py-1 text-muted/60" title="Arrives in phase 4">Idea</span>
          <span className="rounded-lg px-2.5 py-1 text-muted/60" title="Arrives in phase 3">Trade</span>
        </div>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What needs to be done today?"
          className="w-full bg-transparent text-lg outline-none placeholder:text-muted/60"
        />
        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          <label className="flex items-center gap-2 text-muted">
            <input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} />
            Make it a top 3 priority
          </label>
          <div className="flex items-center gap-3">
            {status && <span className="text-accent">{status}</span>}
            <button disabled={pending} className="rounded-lg bg-accent px-3 py-1.5 font-medium text-white disabled:opacity-60 dark:text-bg">
              Add
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">Enter to add · Esc to close</p>
      </form>
    </div>
  );
}
