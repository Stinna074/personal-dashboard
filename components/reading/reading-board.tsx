"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, GraduationCap, Headphones, Newspaper, Pencil, Play, Plus, Star, Trash2, Shapes } from "lucide-react";
import { deleteReadingItem, saveReadingItem, setReadingProgress, setReadingStatus } from "@/actions/reading";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { Card, EmptyState, PageHeader, pillPrimary, pillSecondary } from "@/components/ui";

export type ReadingView = { id: string; title: string; author: string | null; kind: string; status: "want" | "doing" | "done"; current: number | null; total: number | null; rating: number | null; notes: string | null; finishedOn: string | null };

const KINDS = [
  { value: "book", label: "Book", unit: "pages", icon: <BookOpen size={15} /> },
  { value: "course", label: "Course", unit: "lessons", icon: <GraduationCap size={15} /> },
  { value: "podcast", label: "Podcast", unit: "episodes", icon: <Headphones size={15} /> },
  { value: "article", label: "Article", unit: "parts", icon: <Newspaper size={15} /> },
  { value: "other", label: "Other", unit: "parts", icon: <Shapes size={15} /> },
];
const kindOf = (k: string) => KINDS.find((x) => x.value === k) ?? KINDS[4];
const dmy = (d: string) => d.split("-").reverse().join("-");

export function ReadingBoard({ items, year }: { items: ReadingView[]; year: string }) {
  const [editing, setEditing] = useState<ReadingView | "new" | null>(null);
  const doing = items.filter((i) => i.status === "doing");
  const want = items.filter((i) => i.status === "want");
  const done = items.filter((i) => i.status === "done").sort((a, b) => (b.finishedOn ?? "").localeCompare(a.finishedOn ?? ""));
  const doneThisYear = done.filter((i) => i.finishedOn?.startsWith(year)).length;

  const addButton = (
    <button onClick={() => setEditing("new")} className={pillPrimary}>
      <Plus size={15} /> Add a book or course
    </button>
  );

  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader
        title="Reading & learning"
        subtitle={items.length ? `${doneThisYear} finished in ${year}. A goal can count these for you.` : "Books, courses and podcasts, with where you are."}
        actions={addButton}
      />
      {items.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={24} />}
          title="What are you reading or learning?"
          text="Keep track of books, courses and podcasts: what you're on now, what's next, and what you thought of the ones you finished."
          action={addButton}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3 uw:gap-8">
          <Card title="Now" subtitle={`${doing.length} going`}>
            {doing.length === 0 ? <p className="text-sm text-muted">Pick something from your list and press Start.</p> : <ul className="space-y-4">{doing.map((i) => <Doing key={i.id} item={i} onEdit={() => setEditing(i)} />)}</ul>}
          </Card>
          <Card title="Next" subtitle={`${want.length} on your list`}>
            {want.length === 0 ? (
              <p className="text-sm text-muted">Your list is empty. Add what you want to read or learn next.</p>
            ) : (
              <ul className="divide-y divide-line">
                {want.map((i) => (
                  <li key={i.id}>
                    <Row item={i} onEdit={() => setEditing(i)} action={<StatusButton id={i.id} to="doing" label="Start" icon={<Play size={13} />} />} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Finished" subtitle={`${done.length} in total`}>
            {done.length === 0 ? (
              <p className="text-sm text-muted">Finished items land here, with your rating.</p>
            ) : (
              <ul className="divide-y divide-line">
                {done.map((i) => (
                  <li key={i.id}>
                    <Row
                      item={i}
                      onEdit={() => setEditing(i)}
                      extra={`${i.finishedOn ? dmy(i.finishedOn) : ""}${i.rating ? ` · ${"★".repeat(i.rating)}` : ""}`}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      {editing && <ReadingForm item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Row({ item, onEdit, action, extra }: { item: ReadingView; onEdit: () => void; action?: React.ReactNode; extra?: string }) {
  return (
    <div className="flex items-center gap-3 py-2.5 text-sm">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card-hover text-muted">{kindOf(item.kind).icon}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{item.title}</div>
        <div className="truncate text-xs text-muted">{[item.author, extra].filter(Boolean).join(" · ") || kindOf(item.kind).label}</div>
      </div>
      {action}
      <button onClick={onEdit} aria-label={`Edit ${item.title}`} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg">
        <Pencil size={14} />
      </button>
    </div>
  );
}

function StatusButton({ id, to, label, icon }: { id: string; to: "want" | "doing" | "done"; label: string; icon: React.ReactNode }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button onClick={() => start(async () => { await setReadingStatus(id, to); router.refresh(); })} disabled={pending} className={`${pillSecondary} min-h-9 px-3 py-1 text-xs`}>
      {icon} {label}
    </button>
  );
}

function Doing({ item, onEdit }: { item: ReadingView; onEdit: () => void }) {
  const [value, setValue] = useState(item.current ?? 0);
  const [pending, start] = useTransition();
  const router = useRouter();
  const unit = kindOf(item.kind).unit;
  const pct = item.total ? Math.round((Math.min(value, item.total) / item.total) * 100) : null;
  return (
    <li>
      <Row item={item} onEdit={onEdit} action={<StatusButton id={item.id} to="done" label="Finished" icon={<Check size={13} />} />} />
      <div className="mt-1 flex items-center gap-3 pl-12">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-card-hover" role="progressbar" aria-label={`Progress of ${item.title}`} aria-valuenow={pct ?? undefined} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct ?? 0}%` }} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => { await setReadingProgress(item.id, value); router.refresh(); });
          }}
          className="flex items-center gap-1 text-xs text-muted"
        >
          <label className="sr-only" htmlFor={`p-${item.id}`}>Where you are ({unit})</label>
          <input
            id={`p-${item.id}`}
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(Number(e.target.value.replace(/\D/g, "")) || 0)}
            onBlur={() => value !== (item.current ?? 0) && start(async () => { await setReadingProgress(item.id, value); router.refresh(); })}
            className="w-14 rounded-md border border-line bg-card px-1.5 py-1 text-right tabular-nums text-fg"
            disabled={pending}
          />
          <span>{item.total ? `of ${item.total} ${unit}` : unit}</span>
        </form>
      </div>
    </li>
  );
}

function ReadingForm({ item, onClose }: { item: ReadingView | null; onClose: () => void }) {
  const [f, setF] = useState({
    title: item?.title ?? "",
    author: item?.author ?? "",
    kind: item?.kind ?? "book",
    status: item?.status ?? "want",
    current: item?.current != null ? String(item.current) : "",
    total: item?.total != null ? String(item.total) : "",
    rating: item?.rating ? String(item.rating) : "",
    notes: item?.notes ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));
  const unit = kindOf(f.kind).unit;

  return (
    <Modal title={item ? `Edit ${item.title}` : "Add a book or course"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveReadingItem({ id: item?.id, ...f });
            if (res.error) return setError(res.error);
            onClose();
            router.refresh();
          });
        }}
      >
        <label className="block">
          <span className={labelClass}>Title</span>
          <input value={f.title} onChange={(e) => set("title", e.target.value)} autoFocus={!item} className={`${inputClass} mt-1`} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Author or maker (optional)</span>
            <input value={f.author} onChange={(e) => set("author", e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="block">
            <span className={labelClass}>Type</span>
            <select value={f.kind} onChange={(e) => set("kind", e.target.value)} className={`${inputClass} mt-1`}>
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend className={labelClass}>Status</legend>
          <div className="mt-1 grid grid-cols-3 gap-1 rounded-full bg-card-hover p-1 text-sm">
            {(["want", "doing", "done"] as const).map((s) => (
              <button key={s} type="button" onClick={() => set("status", s)} aria-pressed={f.status === s} className={`min-h-9 rounded-full ${f.status === s ? "bg-brand font-medium" : "text-muted hover:text-fg"}`}>
                {s === "want" ? "Want to" : s === "doing" ? "Busy with it" : "Finished"}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Where you are ({unit})</span>
            <input inputMode="numeric" value={f.current} onChange={(e) => set("current", e.target.value.replace(/\D/g, ""))} className={`${inputClass} mt-1`} />
          </label>
          <label className="block">
            <span className={labelClass}>Total {unit} (optional)</span>
            <input inputMode="numeric" value={f.total} onChange={(e) => set("total", e.target.value.replace(/\D/g, ""))} className={`${inputClass} mt-1`} />
          </label>
        </div>
        {f.status === "done" && (
          <fieldset>
            <legend className={labelClass}>Your rating</legend>
            <div className="mt-1 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => set("rating", f.rating === String(n) ? "" : String(n))} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={Number(f.rating) >= n} className="grid size-9 place-items-center rounded-full hover:bg-card-hover">
                  <Star size={18} className={Number(f.rating) >= n ? "fill-accent text-accent" : "text-muted"} />
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <label className="block">
          <span className={labelClass}>Notes (optional)</span>
          <textarea value={f.notes} onChange={(e) => set("notes", e.target.value)} rows={3} placeholder="What you learned, quotes, who recommended it…" className={`${inputClass} mt-1`} />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={pending} className={pillPrimary}>
            Save
          </button>
          <button type="button" onClick={onClose} className={pillSecondary}>
            Cancel
          </button>
          {item && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (confirm(`Delete "${item.title}"?`)) start(async () => { await deleteReadingItem(item.id); onClose(); router.refresh(); });
              }}
              className="ml-auto inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-danger"
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
