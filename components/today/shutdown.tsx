"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Moon, Plus, Star } from "lucide-react";
import { finishShutdown } from "@/actions/shutdown";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { pillPrimary, pillSecondary } from "@/components/ui";

type T = { id: string; title: string; isPriority?: boolean };

/** Evening card on Today: a 2-minute close of the day. */
export function Shutdown({ doneCount, open, repeatingOpen, tomorrow }: { doneCount: number; open: T[]; repeatingOpen: number; tomorrow: T[] }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <div className="glass card-shadow flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 text-sm">
        <span className="flex items-center gap-2">
          <Moon size={16} className="text-accent" />
          <span>
            <span className="font-semibold">Close your day</span>
            <span className="text-muted">. Two minutes: move what&apos;s left, pick tomorrow&apos;s top 3, write one line.</span>
          </span>
        </span>
        <button onClick={() => setShow(true)} className={`${pillPrimary} px-3 py-1.5 text-xs`}>
          Start
        </button>
      </div>
      {show && <ShutdownForm doneCount={doneCount} open={open} repeatingOpen={repeatingOpen} tomorrow={tomorrow} onClose={() => setShow(false)} />}
    </>
  );
}

function ShutdownForm({ doneCount, open, repeatingOpen, tomorrow, onClose }: { doneCount: number; open: T[]; repeatingOpen: number; tomorrow: T[]; onClose: () => void }) {
  const [keep, setKeep] = useState<Record<string, boolean>>(() => Object.fromEntries(open.map((t) => [t.id, true])));
  const [extra, setExtra] = useState<{ title: string; top: boolean }[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [top, setTop] = useState<string[]>(() => tomorrow.filter((t) => t.isPriority).map((t) => t.id).slice(0, 3));
  const [journal, setJournal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const candidates = [...tomorrow, ...open.filter((t) => keep[t.id])];
  const topCount = top.filter((id) => candidates.some((c) => c.id === id)).length + extra.filter((e) => e.top).length;

  function toggleTop(id: string) {
    setTop((s) => (s.includes(id) ? s.filter((x) => x !== id) : topCount >= 3 ? s : [...s, id]));
  }

  return (
    <Modal title="Close your day" onClose={onClose} wide>
      <div className="space-y-6">
        <p className="text-sm">
          {doneCount > 0 ? (
            <>
              You finished <span className="font-semibold">{doneCount} {doneCount === 1 ? "task" : "tasks"}</span> today. Nice work.
            </>
          ) : (
            "No tasks ticked off today. That happens; tomorrow is a new day."
          )}
        </p>

        <section>
          <h3 className={labelClass}>Not finished</h3>
          {open.length === 0 ? (
            <p className="mt-1 text-sm text-muted">Everything is done.</p>
          ) : (
            <ul className="mt-1 divide-y divide-line">
              {open.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-1.5 text-sm">
                  <span className="min-w-0 flex-1 break-words">{t.title}</span>
                  <div className="grid shrink-0 grid-cols-2 gap-1 rounded-full bg-card-hover p-1 text-xs" role="group" aria-label={`What to do with ${t.title}`}>
                    <button type="button" aria-pressed={keep[t.id]} onClick={() => setKeep((k) => ({ ...k, [t.id]: true }))} className={`min-h-8 rounded-full px-3 ${keep[t.id] ? "bg-brand font-medium" : "text-muted"}`}>
                      Tomorrow
                    </button>
                    <button type="button" aria-pressed={!keep[t.id]} onClick={() => { setKeep((k) => ({ ...k, [t.id]: false })); setTop((s) => s.filter((x) => x !== t.id)); }} className={`min-h-8 rounded-full px-3 ${!keep[t.id] ? "bg-brand font-medium" : "text-muted"}`}>
                      Drop
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {repeatingOpen > 0 && <p className="mt-1 text-xs text-muted">{repeatingOpen} repeating {repeatingOpen === 1 ? "task comes" : "tasks come"} back by {repeatingOpen === 1 ? "itself" : "themselves"}.</p>}
        </section>

        <section>
          <h3 className={labelClass}>Tomorrow&apos;s top 3 ({topCount} of 3)</h3>
          <ul className="mt-1 divide-y divide-line">
            {candidates.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => toggleTop(t.id)} aria-pressed={top.includes(t.id)} className="flex min-h-10 w-full items-center gap-3 text-left text-sm">
                  <Star size={17} className={top.includes(t.id) ? "fill-warn text-warn" : "text-muted/60"} />
                  <span className="min-w-0 flex-1 break-words">{t.title}</span>
                </button>
              </li>
            ))}
            {extra.map((e, i) => (
              <li key={`new-${i}`}>
                <button
                  type="button"
                  onClick={() => setExtra((x) => x.map((y, j) => (j === i ? { ...y, top: !y.top && topCount < 3 ? true : false } : y)))}
                  aria-pressed={e.top}
                  className="flex min-h-10 w-full items-center gap-3 text-left text-sm"
                >
                  <Star size={17} className={e.top ? "fill-warn text-warn" : "text-muted/60"} />
                  <span className="min-w-0 flex-1 break-words">{e.title}</span>
                  <span className="text-xs text-muted">new</span>
                </button>
              </li>
            ))}
          </ul>
          {candidates.length + extra.length === 0 && <p className="mt-1 text-sm text-muted">Nothing planned for tomorrow yet. Add something below.</p>}
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = newTitle.trim();
              if (!t) return;
              setExtra((x) => [...x, { title: t, top: topCount < 3 }]);
              setNewTitle("");
            }}
          >
            <label htmlFor="shutdown-new" className="sr-only">Add a task for tomorrow</label>
            <input id="shutdown-new" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Add a task for tomorrow" className={inputClass} />
            <button aria-label="Add task for tomorrow" className="grid size-10 shrink-0 place-items-center rounded-full bg-card-hover text-muted hover:text-fg">
              <Plus size={16} />
            </button>
          </form>
        </section>

        <label className="block">
          <span className={labelClass}>One line about today (optional, goes in your journal)</span>
          <textarea value={journal} onChange={(e) => setJournal(e.target.value)} rows={2} placeholder="What went well? What would you do differently?" className={`${inputClass} mt-1`} />
        </label>

        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await finishShutdown({
                  moveIds: open.filter((t) => keep[t.id]).map((t) => t.id),
                  dropIds: open.filter((t) => !keep[t.id]).map((t) => t.id),
                  topIds: top.filter((id) => candidates.some((c) => c.id === id)),
                  newTasks: extra,
                  journal,
                });
                if (!res.ok) return setError("Something went wrong. Try again.");
                onClose();
                router.refresh();
              })
            }
            className={pillPrimary}
          >
            <Moon size={15} /> Close the day
          </button>
          <button type="button" onClick={onClose} className={pillSecondary}>
            Not now
          </button>
        </div>
      </div>
    </Modal>
  );
}
