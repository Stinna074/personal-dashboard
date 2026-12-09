"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play, Square, Timer, X } from "lucide-react";
import { logFocus } from "@/actions/focus";
import { nowMs } from "@/lib/dates";

// A focus block (pomodoro) on one task. Started from a task on Today, or with the Focus button.
// The end time is kept in the browser, so a page reload doesn't lose the timer.

type Run = { taskId: string | null; title: string; minutes: number; endsAt: number | null; leftMs: number | null; startedAt: number };
type Setup = { taskId: string | null; title: string };
const KEY = "focus-timer";
const PRESETS = [15, 25, 50];

// The running timer lives in localStorage, read through a tiny store so every open tab agrees.
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
const snapshot = () => localStorage.getItem(KEY);
const serverSnapshot = () => null;
function store(r: Run | null) {
  if (r) localStorage.setItem(KEY, JSON.stringify(r));
  else localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}
function parse(raw: string | null): Run | null {
  try {
    return raw ? (JSON.parse(raw) as Run) : null;
  } catch {
    return null;
  }
}
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function chime() {
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = [660, 880, 990][i];
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.22);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.25);
    });
  } catch {
    // No sound available: the screen message is enough.
  }
}

export function FocusTimer() {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const run = useMemo(() => parse(raw), [raw]);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [now, setNow] = useState(nowMs);
  const [message, setMessage] = useState<string | null>(null);
  const finishing = useRef(false);
  const router = useRouter();

  useEffect(() => {
    const onStart = (e: Event) => {
      const d = (e as CustomEvent<{ taskId?: string; title?: string }>).detail ?? {};
      setMessage(null);
      setSetup({ taskId: d.taskId ?? null, title: d.title ?? "" });
    };
    window.addEventListener("start-focus", onStart);
    return () => window.removeEventListener("start-focus", onStart);
  }, []);

  const save = useCallback(
    async (r: Run, minutes: number, text: string) => {
      store(null);
      document.title = document.title.replace(/^\(\d+:\d+\) /, "");
      if (minutes >= 1) {
        await logFocus({ minutes, taskId: r.taskId, label: r.title });
        setMessage(text.replace("{m}", String(minutes)));
        router.refresh();
      } else setMessage("Stopped. Less than a minute, so nothing was saved.");
    },
    [router],
  );

  // Tick once a second while running.
  useEffect(() => {
    if (!run || run.endsAt === null) return;
    const t = setInterval(() => setNow(nowMs()), 1000);
    return () => clearInterval(t);
  }, [run]);

  const left = run ? (run.endsAt !== null ? run.endsAt - now : (run.leftMs ?? 0)) : 0;

  useEffect(() => {
    if (!run || run.endsAt === null) return;
    const base = document.title.replace(/^\(\d+:\d+\) /, "");
    document.title = left > 0 ? `(${mmss(left)}) ${base}` : base;
    if (left <= 0 && !finishing.current) {
      finishing.current = true;
      chime();
      void save(run, run.minutes, "Focus block done: {m} minutes saved. Take a short break.").finally(() => (finishing.current = false));
    }
  }, [left, run, save]);

  function start(minutes: number) {
    if (!setup) return;
    const t = nowMs();
    store({ taskId: setup.taskId, title: setup.title, minutes, endsAt: t + minutes * 60_000, leftMs: null, startedAt: t });
    setNow(t);
    setSetup(null);
  }

  function pauseResume() {
    if (!run) return;
    const t = nowMs();
    store(run.endsAt !== null ? { ...run, endsAt: null, leftMs: run.endsAt - t } : { ...run, endsAt: t + (run.leftMs ?? 0), leftMs: null });
    setNow(t);
  }

  function stop() {
    if (!run) return;
    const spent = Math.floor((run.minutes * 60_000 - left) / 60_000);
    void save(run, spent, "Stopped early: {m} minutes saved.");
  }

  if (setup) {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-4 sm:items-center" onMouseDown={() => setSetup(null)}>
        <div role="dialog" aria-label="Start a focus block" onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-3xl border border-line bg-bg p-6 card-shadow">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">Focus block</h2>
              <p className="mt-1 truncate text-sm text-muted">{setup.title || "No task, just focus"}</p>
            </div>
            <button onClick={() => setSetup(null)} aria-label="Close" className="grid size-9 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg">
              <X size={18} />
            </button>
          </div>
          {run && <p className="mt-3 rounded-xl bg-card-hover px-3 py-2 text-xs text-muted">A focus block is already running. Starting a new one replaces it without saving.</p>}
          <p className="mt-4 text-sm">How long?</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {PRESETS.map((m) => (
              <button key={m} autoFocus={m === 25} onClick={() => start(m)} className={`min-h-11 rounded-2xl text-sm font-medium ${m === 25 ? "bg-brand" : "bg-card-hover hover:opacity-80"}`}>
                {m} min
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Phone away, one task only. You hear a short sound when the time is up.</p>
        </div>
      </div>
    );
  }

  if (!run) {
    if (!message) return null;
    return (
      <div role="status" className="glass card-shadow fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 text-sm md:bottom-6">
        <Timer size={15} className="shrink-0 text-accent" />
        <span>{message}</span>
        <button onClick={() => setMessage(null)} aria-label="Close message" className="grid size-8 place-items-center rounded-full text-muted hover:text-fg">
          <X size={14} />
        </button>
      </div>
    );
  }

  const paused = run.endsAt === null;
  return (
    <div role="timer" aria-label="Focus timer" className="bg-brand card-shadow fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 md:bottom-6">
      <Timer size={15} className="shrink-0 opacity-80" />
      <span className="figure text-lg tabular-nums">{mmss(left)}</span>
      <span className="hidden max-w-[16rem] truncate text-sm opacity-80 sm:inline">{run.title || "Focus"}</span>
      <button onClick={pauseResume} aria-label={paused ? "Resume" : "Pause"} className="grid size-9 place-items-center rounded-full hover:bg-on-ink/15">
        {paused ? <Play size={15} /> : <Pause size={15} />}
      </button>
      <button onClick={stop} aria-label="Stop and save" title="Stop and save the minutes so far" className="grid size-9 place-items-center rounded-full hover:bg-on-ink/15">
        <Square size={14} />
      </button>
    </div>
  );
}
