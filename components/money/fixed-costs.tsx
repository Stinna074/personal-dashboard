"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { deleteFixedCost, saveFixedCost } from "@/actions/fixed";
import { DateInput } from "@/components/date-input";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { pillPrimary, pillSecondary } from "@/components/ui";
import { eur } from "@/lib/dates";

type Category = { id: string; name: string; kind: string };
export type FixedCostView = { id: string; name: string; amount: number; categoryId: string; category: string; interval: string; nextDay: string; match: string | null; active: boolean };

const dmy = (d: string) => d.split("-").reverse().join("-");
const perMonth = (c: { amount: number; interval: string }) => (c.interval === "yearly" ? c.amount / 12 : c.amount);

export function FixedCosts({ costs, categories, today, bookedThisMonth }: { costs: FixedCostView[]; categories: Category[]; today: string; bookedThisMonth: number }) {
  const [editing, setEditing] = useState<FixedCostView | "new" | null>(null);
  const active = costs.filter((c) => c.active);
  const month = active.reduce((s, c) => s + perMonth(c), 0);

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-card-hover px-3 py-2">
          <dt className="text-xs text-muted">Per month</dt>
          <dd className="figure text-lg">{eur(month)}</dd>
        </div>
        <div className="rounded-2xl bg-card-hover px-3 py-2">
          <dt className="text-xs text-muted">Per year</dt>
          <dd className="figure text-lg">{eur(month * 12)}</dd>
        </div>
        <div className="rounded-2xl bg-card-hover px-3 py-2">
          <dt className="text-xs text-muted">Booked this month</dt>
          <dd className="figure text-lg">{eur(bookedThisMonth)}</dd>
        </div>
      </dl>

      {costs.length === 0 ? (
        <p className="text-sm text-muted">Add rent, insurance and subscriptions once. They are booked by themselves on their day, also when the PC was off that day.</p>
      ) : (
        <ul className="divide-y divide-line">
          {costs.map((c) => (
            <li key={c.id} className={`flex items-center gap-3 py-2 text-sm ${c.active ? "" : "opacity-60"}`}>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{c.name}</div>
                <div className="text-xs text-muted">
                  {c.category}. {c.interval === "yearly" ? "Yearly" : "Monthly"}, next on {dmy(c.nextDay)}
                  {!c.active && ". Paused"}
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div>{eur(c.amount)}</div>
                {c.interval === "yearly" && <div className="text-xs text-muted">{eur(c.amount / 12)} / month</div>}
              </div>
              <button onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`} className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
                <Pencil size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button onClick={() => setEditing("new")} className={pillSecondary}>
        <Plus size={15} /> Add a fixed cost
      </button>

      {editing && (
        <FixedCostForm cost={editing === "new" ? null : editing} categories={categories.filter((c) => c.kind === "expense")} today={today} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function FixedCostForm({ cost, categories, today, onClose }: { cost: FixedCostView | null; categories: Category[]; today: string; onClose: () => void }) {
  const [f, setF] = useState({
    name: cost?.name ?? "",
    amount: cost ? String(cost.amount).replace(".", ",") : "",
    categoryId: cost?.categoryId ?? categories.find((c) => /subscr|abonnement/i.test(c.name))?.id ?? categories[0]?.id ?? "",
    interval: cost?.interval ?? "monthly",
    nextDay: cost?.nextDay ?? today,
    match: cost?.match ?? "",
    active: cost?.active ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <Modal title={cost ? `Edit ${cost.name}` : "New fixed cost"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveFixedCost({ id: cost?.id, ...f });
            if (res.error) return setError(res.error);
            onClose();
            router.refresh();
          });
        }}
      >
        <label className="block">
          <span className={labelClass}>Name</span>
          <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Netflix, rent, car insurance" className={`${inputClass} mt-1`} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Amount</span>
            <input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="€ 0,00" className={`${inputClass} mt-1`} />
          </label>
          <label className="block">
            <span className={labelClass}>How often</span>
            <select value={f.interval} onChange={(e) => setF({ ...f, interval: e.target.value })} className={`${inputClass} mt-1`}>
              <option value="monthly">Every month</option>
              <option value="yearly">Every year</option>
            </select>
          </label>
        </div>
        <label className="block">
          <span className={labelClass}>Category</span>
          <select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })} className={`${inputClass} mt-1`}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className={labelClass}>Next payment</span>
          <div className="mt-1">
            <DateInput value={f.nextDay} onChange={(v) => setF({ ...f, nextDay: v })} className={inputClass} aria-label="Next payment" />
          </div>
          <p className="mt-1 text-xs text-muted">Booked on this date, then on the same day every {f.interval === "yearly" ? "year" : "month"}. A date in the past is booked right away.</p>
        </div>
        <label className="block">
          <span className={labelClass}>Name in your bank file (optional)</span>
          <input value={f.match} onChange={(e) => setF({ ...f, match: e.target.value })} placeholder="e.g. vattenfall" className={`${inputClass} mt-1`} />
          <span className="mt-1 block text-xs text-muted">So the bank import knows this payment is already booked. Leave empty to use the name.</span>
        </label>
        {cost && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="size-4 accent-[var(--accent)]" />
            Active (untick to pause)
          </label>
        )}
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={pending} className={pillPrimary}>
            Save
          </button>
          <button type="button" onClick={onClose} className={pillSecondary}>
            Cancel
          </button>
          {cost && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (confirm(`Delete "${cost.name}"? Payments already booked stay.`)) start(async () => { await deleteFixedCost(cost.id); onClose(); router.refresh(); });
              }}
              className="ml-auto inline-flex items-center gap-1 text-sm text-muted hover:text-danger"
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
