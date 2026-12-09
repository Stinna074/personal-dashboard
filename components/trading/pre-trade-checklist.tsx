"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ListChecks, Pencil, RotateCcw } from "lucide-react";
import { saveSetupChecklist } from "@/actions/trading";
import { inputClass } from "@/components/modal";
import { pillPrimary, pillSecondary } from "@/components/ui";

type Setup = { id: string; name: string; checklist: string[] };

/** Tick every point before you enter. Ticks are not saved; they reset when you pick another setup. */
export function PreTradeChecklist({ setups }: { setups: Setup[] }) {
  const [id, setId] = useState(setups[0]?.id ?? "");
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const setup = setups.find((s) => s.id === id);

  if (!setups.length) return <p className="text-sm text-muted">Add a setup first (in the Setups list below), then give it a checklist.</p>;

  const all = !!setup && setup.checklist.length > 0 && ticked.size === setup.checklist.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {setups.map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={s.id === id}
            onClick={() => {
              setId(s.id);
              setTicked(new Set());
              setEditing(false);
            }}
            className={`rounded-full px-3 py-1 text-xs ${s.id === id ? "bg-brand font-medium" : "border border-line text-muted hover:text-fg"}`}
          >
            {s.name}
            {s.checklist.length > 0 && <span className="ml-1 opacity-60">{s.checklist.length}</span>}
          </button>
        ))}
      </div>

      {setup && editing ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              await saveSetupChecklist(setup.id, draft);
              setEditing(false);
              setTicked(new Set());
              router.refresh();
            });
          }}
        >
          <label className="block text-xs text-muted" htmlFor="checklist-text">
            One point per line, for {setup.name}
          </label>
          <textarea
            id="checklist-text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={6}
            placeholder={"Trend on the 15 min agrees\nNo red news in the next 30 min\nStop and target set before entry\nStill within my daily loss limit"}
            className={inputClass}
          />
          <div className="flex gap-2">
            <button disabled={pending} className={pillPrimary}>
              Save checklist
            </button>
            <button type="button" onClick={() => setEditing(false)} className={pillSecondary}>
              Cancel
            </button>
          </div>
        </form>
      ) : setup && setup.checklist.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          No checklist for {setup.name} yet.
          <button
            onClick={() => {
              setDraft("");
              setEditing(true);
            }}
            className={`${pillSecondary} px-3 py-1 text-xs`}
          >
            <Pencil size={13} /> Write one
          </button>
        </div>
      ) : (
        setup && (
          <>
            <ul className="space-y-1.5">
              {setup.checklist.map((point, i) => {
                const on = ticked.has(i);
                return (
                  <li key={i}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-card-hover">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => {
                          const next = new Set(ticked);
                          if (on) next.delete(i);
                          else next.add(i);
                          setTicked(next);
                        }}
                        className="mt-0.5 size-4 accent-[var(--accent)]"
                      />
                      <span className={on ? "text-muted line-through" : ""}>{point}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${all ? "bg-brand" : "bg-card-hover text-muted"}`}>
                {all ? <Check size={13} /> : <ListChecks size={13} />}
                {all ? "All checked. Good to go." : `${ticked.size} of ${setup.checklist.length} checked`}
              </span>
              <button onClick={() => setTicked(new Set())} className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg" aria-label="Clear ticks" title="Clear ticks">
                <RotateCcw size={14} />
              </button>
              <button
                onClick={() => {
                  setDraft(setup.checklist.join("\n"));
                  setEditing(true);
                }}
                className="ml-auto inline-flex min-h-8 items-center gap-1 text-xs text-muted hover:text-fg"
              >
                <Pencil size={12} /> Edit points
              </button>
            </div>
          </>
        )
      )}
    </div>
  );
}
