"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ListTodo, Rocket, Trash2, Video } from "lucide-react";
import { addInboxItem, convertInboxItem, deleteInboxItem, setInboxProcessed } from "@/actions/business";
import { inputClass } from "@/components/modal";

type Item = { id: string; text: string; processed: boolean; created: string };

export function Inbox({ items }: { items: Item[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [showDone, setShowDone] = useState(false);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });
  const open = items.filter((i) => !i.processed);
  const done = items.filter((i) => i.processed);

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          const value = text;
          setText("");
          run(() => addInboxItem(value));
        }}
        className="flex gap-2"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Capture an idea… (or Ctrl+K anywhere)" aria-label="New idea" className={inputClass} />
        <button disabled={pending} className="bg-brand rounded-lg px-4 text-sm font-medium">
          Save
        </button>
      </form>
      <ul className="mt-3 divide-y divide-line">
        {open.length === 0 && <li className="py-3 text-sm text-muted">Inbox zero.</li>}
        {open.map((i) => (
          <li key={i.id} className="group flex items-start gap-2 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <div>{i.text}</div>
              <div className="text-xs text-muted">{i.created}</div>
            </div>
            <span className="flex shrink-0 gap-0.5 text-muted">
              <Action label="Make it a task for today" onClick={() => run(() => convertInboxItem(i.id, "task"))}>
                <ListTodo size={15} />
              </Action>
              <Action label="Make it a video idea" onClick={() => run(() => convertInboxItem(i.id, "content"))}>
                <Video size={15} />
              </Action>
              <Action label="Make it a project" onClick={() => run(() => convertInboxItem(i.id, "project"))}>
                <Rocket size={15} />
              </Action>
              <Action label="Mark as handled" onClick={() => run(() => setInboxProcessed(i.id, true))}>
                <Check size={15} />
              </Action>
              <Action label="Delete" danger onClick={() => run(() => deleteInboxItem(i.id))}>
                <Trash2 size={15} />
              </Action>
            </span>
          </li>
        ))}
      </ul>
      {done.length > 0 && (
        <button onClick={() => setShowDone(!showDone)} className="mt-2 text-xs text-muted hover:text-fg">
          {showDone ? "Hide" : "Show"} handled ({done.length})
        </button>
      )}
      {showDone && (
        <ul className="mt-2 space-y-1">
          {done.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-2 text-sm text-muted">
              <span className="line-through">{i.text}</span>
              <button onClick={() => run(() => setInboxProcessed(i.id, false))} className="text-xs hover:text-fg">
                Undo
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Action({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className={`rounded p-1.5 hover:bg-card-hover ${danger ? "hover:text-danger" : "hover:text-fg"}`}>
      {children}
    </button>
  );
}
