"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Car, CheckCheck, FileClock, FileText, HeartPulse, Home, IdCard, Landmark, Pencil, Plus, Repeat, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { completeAdminItem, deleteAdminItem, reopenAdminItem, saveAdminItem } from "@/actions/life-admin";
import { DateInput } from "@/components/date-input";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { Card, EmptyState, PageHeader, pillPrimary, pillSecondary } from "@/components/ui";
import { ADMIN_CATEGORIES, ADMIN_SUGGESTIONS, REMIND_OPTIONS, REPEAT_OPTIONS, adminStatus, dueLabel, type AdminLike } from "@/lib/life-admin";

export type AdminView = AdminLike & { notes: string | null; doneAt: string | null };

const ICONS: Record<string, React.ReactNode> = {
  id: <IdCard size={16} />,
  vehicle: <Car size={16} />,
  insurance: <ShieldCheck size={16} />,
  contract: <FileText size={16} />,
  tax: <Landmark size={16} />,
  home: <Home size={16} />,
  health: <HeartPulse size={16} />,
  other: <FileClock size={16} />,
};
const dmy = (d: string) => d.split("-").reverse().join("-");
const repeatLabel = (m: number | null) => (m ? (REPEAT_OPTIONS.find((r) => r.value === m)?.label ?? `Every ${m} months`) : "");

type Draft = Partial<AdminView> & { title: string };

export function AdminBoard({ items, today }: { items: AdminView[]; today: string }) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const groups = {
    overdue: items.filter((i) => adminStatus(i, today) === "overdue"),
    soon: items.filter((i) => adminStatus(i, today) === "soon"),
    later: items.filter((i) => adminStatus(i, today) === "later"),
    done: items.filter((i) => adminStatus(i, today) === "done"),
  };

  const addButton = (
    <button onClick={() => setEditing({ title: "" })} className={pillPrimary}>
      <Plus size={15} /> Add a date
    </button>
  );
  const suggestions = (center: boolean) => (
    <div className={`flex flex-wrap gap-2 ${center ? "justify-center" : ""}`}>
      {ADMIN_SUGGESTIONS.filter((s) => !items.some((i) => i.title === s.title)).map((s) => (
        <button key={s.title} onClick={() => setEditing({ ...s })} className={`${pillSecondary} px-3 py-1.5 text-xs`}>
          <Plus size={13} /> {s.title}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader title="Life admin" subtitle="Dates that are easy to forget. You get a reminder before each one, on Today and on your phone." actions={addButton} />

      {items.length === 0 ? (
        <EmptyState
          icon={<FileClock size={24} />}
          title="Stop paying for a missed deadline"
          text="Add the dates you can't miss: when your passport expires, the car inspection, insurance renewals, contracts that end. Tap one to start:"
          action={suggestions(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 uw:grid-cols-3 uw:gap-8">
          {groups.overdue.length > 0 && <Group title="Overdue" tone="danger" items={groups.overdue} today={today} onEdit={setEditing} />}
          <Group title="Coming up" subtitle="Close enough that you get a reminder" items={groups.soon} today={today} onEdit={setEditing} empty="Nothing due soon. Enjoy the quiet." />
          <Group title="Later" items={groups.later} today={today} onEdit={setEditing} empty="Nothing planned further ahead." />
          {groups.done.length > 0 && <Group title="Done" items={groups.done} today={today} onEdit={setEditing} />}
          <Card title="Ideas to add" subtitle="Common dates people forget" className="xl:col-span-2 uw:col-span-1">
            {suggestions(false)}
          </Card>
        </div>
      )}

      {editing && <AdminForm draft={editing} today={today} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Group({ title, subtitle, tone, items, today, onEdit, empty }: { title: string; subtitle?: string; tone?: "danger"; items: AdminView[]; today: string; onEdit: (i: AdminView) => void; empty?: string }) {
  return (
    <Card title={<span className={tone === "danger" ? "text-danger" : ""}>{title}</span>} subtitle={subtitle}>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <AdminRow key={i.id} item={i} today={today} onEdit={() => onEdit(i)} />
          ))}
        </ul>
      )}
    </Card>
  );
}

export function AdminRow({ item, today, onEdit }: { item: AdminView; today: string; onEdit?: () => void }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const status = adminStatus(item, today);
  return (
    <li className="flex items-center gap-3 py-2.5 text-sm">
      <span className={`grid size-9 shrink-0 place-items-center rounded-full ${status === "overdue" ? "bg-danger/15 text-danger" : "bg-card-hover text-muted"}`}>{ICONS[item.category] ?? ICONS.other}</span>
      <div className="min-w-0 flex-1">
        <div className={`line-clamp-2 font-medium [overflow-wrap:anywhere] ${status === "done" ? "text-muted line-through" : ""}`}>{item.title}</div>
        <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          <span className={status === "overdue" ? "font-medium text-danger" : ""}>{dmy(item.dueDay)}, {status === "done" ? "done" : dueLabel(item.dueDay, today)}</span>
          {item.repeatMonths ? (
            <span className="inline-flex items-center gap-0.5">
              <Repeat size={11} /> {repeatLabel(item.repeatMonths).toLowerCase()}
            </span>
          ) : null}
        </div>
      </div>
      {status === "done" ? (
        <button onClick={() => start(async () => { await reopenAdminItem(item.id); router.refresh(); })} disabled={pending} className={`${pillSecondary} min-h-9 px-3 py-1 text-xs`}>
          <RotateCcw size={13} /> Undo
        </button>
      ) : (
        <button
          onClick={() => start(async () => { await completeAdminItem(item.id); router.refresh(); })}
          disabled={pending}
          title={item.repeatMonths ? "Done: moves to the next date" : "Mark as done"}
          className={`${pillSecondary} min-h-9 px-3 py-1 text-xs`}
        >
          <CheckCheck size={13} /> {item.repeatMonths ? "Renewed" : "Done"}
        </button>
      )}
      {onEdit && (
        <button onClick={onEdit} aria-label={`Edit ${item.title}`} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg">
          <Pencil size={14} />
        </button>
      )}
    </li>
  );
}

function AdminForm({ draft, today, onClose }: { draft: Draft; today: string; onClose: () => void }) {
  const [f, setF] = useState({
    title: draft.title,
    category: draft.category ?? "other",
    dueDay: draft.dueDay ?? "",
    repeatMonths: String(draft.repeatMonths ?? 0),
    remindDays: draft.remindDays ?? "30,7",
    notes: draft.notes ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));
  const remindOptions = REMIND_OPTIONS.some((o) => o.value === f.remindDays) ? REMIND_OPTIONS : [...REMIND_OPTIONS, { value: f.remindDays, label: `${f.remindDays} days before` }];

  return (
    <Modal title={draft.id ? `Edit ${draft.title}` : "Add a date"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveAdminItem({ id: draft.id, ...f });
            if (res.error) return setError(res.error);
            onClose();
            router.refresh();
          });
        }}
      >
        <label className="block">
          <span className={labelClass}>What</span>
          <input value={f.title} onChange={(e) => set("title", e.target.value)} autoFocus={!draft.title} placeholder="e.g. Passport expires" className={`${inputClass} mt-1`} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Kind</span>
            <select value={f.category} onChange={(e) => set("category", e.target.value)} className={`${inputClass} mt-1`}>
              {ADMIN_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className={labelClass}>Date</span>
            <div className="mt-1">
              <DateInput value={f.dueDay} onChange={(v) => set("dueDay", v)} className={inputClass} aria-label="Date" />
            </div>
          </div>
          <label className="block">
            <span className={labelClass}>Comes back</span>
            <select value={f.repeatMonths} onChange={(e) => set("repeatMonths", e.target.value)} className={`${inputClass} mt-1`}>
              {REPEAT_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Remind me</span>
            <select value={f.remindDays} onChange={(e) => set("remindDays", e.target.value)} className={`${inputClass} mt-1`}>
              {remindOptions.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className={labelClass}>Notes (optional)</span>
          <textarea value={f.notes} onChange={(e) => set("notes", e.target.value)} rows={3} placeholder="Policy number, where the papers are, what to bring…" className={`${inputClass} mt-1`} />
        </label>
        {f.dueDay && f.dueDay < today && !draft.id && <p className="text-xs text-muted">This date is in the past, so it shows as overdue.</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={pending} className={pillPrimary}>
            Save
          </button>
          <button type="button" onClick={onClose} className={pillSecondary}>
            Cancel
          </button>
          {draft.id && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (confirm(`Delete "${draft.title}"?`)) start(async () => { await deleteAdminItem(draft.id!); onClose(); router.refresh(); });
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
