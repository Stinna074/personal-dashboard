"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addTask } from "@/actions/tasks";
import { addInboxItem } from "@/actions/business";
import { getTradeOptions } from "@/actions/trading";
import { TradeForm } from "@/components/trading/trade-form";

// Quick add, opened with Ctrl+K (Windows) or Cmd+K (Mac), or the + button in the top bar.
type Kind = "task" | "idea" | "trade";
type TradeOptions = Awaited<ReturnType<typeof getTradeOptions>>;

const PLACEHOLDER: Record<Kind, string> = {
  task: "What needs to be done today?",
  idea: "Capture an idea for later…",
  trade: "",
};

export function QuickAdd() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("task");
  const [text, setText] = useState("");
  const [priority, setPriority] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [tradeOptions, setTradeOptions] = useState<TradeOptions | null>(null);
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
    function onOpen() {
      setOpen(true);
      setStatus(null);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-quick-add", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-quick-add", onOpen);
    };
  }, []);

  useEffect(() => {
    if (open && kind !== "trade") setTimeout(() => inputRef.current?.focus(), 0);
  }, [open, kind]);

  function choose(k: Kind) {
    setKind(k);
    setStatus(null);
    if (k === "trade") {
      start(async () => {
        const opts = await getTradeOptions();
        if (opts.accounts.length === 0) {
          setKind("task");
          setStatus("Add a trading account first (Trading page).");
          return;
        }
        setTradeOptions(opts);
        setOpen(false);
      });
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    start(async () => {
      if (kind === "task") {
        const res = await addTask(text, { priority });
        setStatus(res.priorityFull ? "Added, but your top 3 is full, so it is a normal task." : "Task added.");
      } else {
        await addInboxItem(text);
        setStatus("Idea saved to your inbox.");
      }
      setText("");
      setPriority(false);
      router.refresh();
    });
  }

  if (tradeOptions) {
    return (
      <TradeForm
        {...tradeOptions}
        onClose={() => {
          setTradeOptions(null);
          setKind("task");
        }}
      />
    );
  }
  if (!open) return null;

  const tab = (k: Kind, label: string, key: string) => (
    <button
      type="button"
      onClick={() => choose(k)}
      className={`rounded-lg px-2.5 py-1 ${kind === k ? "bg-brand font-medium" : "text-muted hover:bg-card-hover hover:text-fg"}`}
    >
      {label} <span className="text-[10px] opacity-60">{key}</span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-scrim p-4 pt-[15vh]" onClick={() => setOpen(false)}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.altKey && ["1", "2", "3"].includes(e.key)) {
            e.preventDefault();
            choose((["task", "idea", "trade"] as Kind[])[Number(e.key) - 1]);
          }
        }}
        className="w-full max-w-lg rounded-3xl border border-line bg-bg p-5 card-shadow"
      >
        <div className="mb-3 flex gap-2 text-sm">
          {tab("task", "Task", "Alt+1")}
          {tab("idea", "Idea", "Alt+2")}
          {tab("trade", "Trade", "Alt+3")}
        </div>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={PLACEHOLDER[kind]}
          className="w-full bg-transparent text-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/40 placeholder:text-muted/60"
        />
        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          {kind === "task" ? (
            <label className="flex items-center gap-2 text-muted">
              <input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} />
              Make it a top 3 priority
            </label>
          ) : (
            <span className="text-muted">Saved to the ideas inbox on Business.</span>
          )}
          <div className="flex items-center gap-3">
            {status && <span className="text-accent">{status}</span>}
            <button disabled={pending} className="bg-brand rounded-lg px-4 py-1.5 font-medium disabled:opacity-60">
              Add
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">Enter to add, Esc to close.</p>
      </form>
    </div>
  );
}
