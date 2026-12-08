"use client";

import { DateInput } from "@/components/date-input";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, PiggyBank, Plus, Trash2, X } from "lucide-react";
import {
  addToSavingsGoal,
  deleteCategory,
  deleteSavingsGoal,
  deleteTransaction,
  saveCategory,
  saveSavingsGoal,
  saveTransaction,
} from "@/actions/money";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { eur } from "@/lib/dates";

type Category = { id: string; name: string; kind: string; monthlyBudget: number | null };
type Tx = { id: string; day: string; amount: number; categoryId: string; note: string | null };
type Goal = { id: string; name: string; target: number; saved: number; deadline: string | null };

const dmy = (d: string) => d.split("-").reverse().join("-");
const toInput = (v: number) => String(v).replace(".", ",");

// ---------- Transactions ----------
export function TransactionForm({ categories, today }: { categories: Category[]; today: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const list = categories.filter((c) => c.kind === kind);
  const [f, setF] = useState({ day: today, amount: "", categoryId: "", note: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const categoryId = list.some((c) => c.id === f.categoryId) ? f.categoryId : (list[0]?.id ?? "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveTransaction({ ...f, categoryId });
          if (res.error) setError(res.error);
          else {
            setF((x) => ({ ...x, amount: "", note: "" }));
            setError(null);
            router.refresh();
          }
        });
      }}
      className="space-y-3"
    >
      <div className="flex gap-1.5">
        {(["expense", "income"] as const).map((k) => (
          <button
            type="button"
            key={k}
            onClick={() => setKind(k)}
            className={`flex-1 rounded-lg py-1.5 text-sm ${kind === k ? "bg-brand font-medium" : "border border-line text-muted hover:bg-card-hover"}`}
          >
            {k === "expense" ? "Expense" : "Income"}
          </button>
        ))}
      </div>
      <div className="grid gap-2">
        <DateInput value={f.day} max={today} onChange={(v) => setF({ ...f, day: v })} className={inputClass} aria-label="Date" />
        <input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="€ 0,00" className={inputClass} aria-label="Amount" />
      </div>
      <select value={categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })} className={inputClass} aria-label="Category">
        {list.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Note (optional)" className={inputClass} />
      {error && <p className="text-sm text-danger">{error}</p>}
      <button disabled={pending} className="bg-brand w-full rounded-lg py-2 text-sm font-medium disabled:opacity-60">
        Add {kind}
      </button>
    </form>
  );
}

export function TransactionList({ transactions, categories }: { transactions: Tx[]; categories: Category[] }) {
  const router = useRouter();
  const [, start] = useTransition();
  const cat = (id: string) => categories.find((c) => c.id === id);
  if (transactions.length === 0) return <p className="text-sm text-muted">No transactions this month yet.</p>;
  return (
    <ul className="divide-y divide-line">
      {transactions.map((t) => {
        const c = cat(t.categoryId);
        const income = c?.kind === "income";
        return (
          <li key={t.id} className="group flex items-center gap-3 py-2 text-sm">
            <span className="w-20 shrink-0 text-muted">{dmy(t.day).slice(0, 5)}</span>
            <span className="min-w-0 flex-1">
              <span className="font-medium">{c?.name}</span>
              {t.note && <span className="text-muted"> · {t.note}</span>}
            </span>
            <span className={`font-semibold tabular-nums ${income ? "text-good" : ""}`}>
              {income ? "+" : "−"}
              {eur(t.amount)}
            </span>
            <button
              aria-label="Delete transaction"
              onClick={() => start(async () => { await deleteTransaction(t.id); router.refresh(); })}
              className="text-muted opacity-100 hover:text-danger md:opacity-0 md:group-hover:opacity-100"
            >
              <Trash2 size={15} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- Categories ----------
export function CategoryManager({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [budget, setBudget] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div>
      <div className="space-y-5">
        {(["expense", "income"] as const).map((k) => (
          <div key={k}>
            <div className="mb-2 label-caps text-muted">{k === "expense" ? "Expenses" : "Income"}</div>
            <ul className="grid gap-y-1">
              {categories
                .filter((c) => c.kind === k)
                .map((c) => (
                  <CategoryRow key={c.id} category={c} onError={setError} />
                ))}
            </ul>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveCategory({ name, kind, monthlyBudget: budget });
            if (res.error) setError(res.error);
            else {
              setName("");
              setBudget("");
              setError(null);
              router.refresh();
            }
          });
        }}
        className="mt-4 flex flex-wrap gap-2"
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category" className={`${inputClass} min-w-0 flex-1`} />
        <select value={kind} onChange={(e) => setKind(e.target.value as "expense")} className={`${inputClass} w-32`} aria-label="Type">
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        {kind === "expense" && <input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Budget / month" className={`${inputClass} w-36`} />}
        <button disabled={pending || !name.trim()} className="bg-brand rounded-lg px-3 text-sm disabled:opacity-50">
          Add
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}

function CategoryRow({ category, onError }: { category: Category; onError: (e: string | null) => void }) {
  const router = useRouter();
  const [name, setName] = useState(category.name);
  const [budget, setBudget] = useState(category.monthlyBudget ? toInput(category.monthlyBudget) : "");
  const [, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = await saveCategory({ id: category.id, name, kind: category.kind as "expense", monthlyBudget: budget });
      onError(res.error ?? null);
      router.refresh();
    });
  return (
    <li className="flex items-center gap-2">
      <input value={name} onChange={(e) => setName(e.target.value)} onBlur={save} className={`${inputClass} min-w-0 flex-1 py-1.5`} aria-label="Category name" />
      {category.kind === "expense" && (
        <div className="w-28 shrink-0">
          <input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} onBlur={save} placeholder="no budget" className={`${inputClass} py-1.5`} aria-label="Monthly budget" />
        </div>
      )}
      <button
        aria-label={`Delete ${category.name}`}
        onClick={() => start(async () => { const res = await deleteCategory(category.id); onError(res.error ?? null); router.refresh(); })}
        className="rounded p-1 text-muted hover:text-danger"
      >
        <X size={15} />
      </button>
    </li>
  );
}

// ---------- Savings goals ----------
export function SavingsGoals({ goals, today }: { goals: Goal[]; today: string }) {
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  return (
    <div>
      {goals.length === 0 && <p className="text-sm text-muted">No savings goals yet.</p>}
      <ul className="space-y-4">
        {goals.map((g) => (
          <GoalRow key={g.id} goal={g} today={today} onEdit={() => setEditing(g)} />
        ))}
      </ul>
      <button onClick={() => setEditing("new")} className="mt-4 flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm text-muted hover:bg-card-hover hover:text-fg">
        <Plus size={16} /> New savings goal
      </button>
      {editing && <GoalForm goal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function GoalRow({ goal: g, today, onEdit }: { goal: Goal; today: string; onEdit: () => void }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [pending, start] = useTransition();
  const pct = Math.min(g.saved / g.target, 1);
  let perMonth: string | null = null;
  if (g.deadline && g.deadline > today && g.saved < g.target) {
    const [y1, m1] = today.split("-").map(Number);
    const [y2, m2] = g.deadline.split("-").map(Number);
    const months = Math.max((y2 - y1) * 12 + (m2 - m1), 1);
    perMonth = eur((g.target - g.saved) / months);
  }
  return (
    <li>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <span className="flex items-center gap-2 font-medium">
          <PiggyBank size={16} className="text-accent" /> {g.name}
          <button aria-label={`Edit ${g.name}`} onClick={onEdit} className="text-muted hover:text-fg">
            <Pencil size={13} />
          </button>
        </span>
        <span className="text-sm tabular-nums">
          <span className="font-semibold">{eur(g.saved)}</span> <span className="text-muted">of {eur(g.target)}</span>
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-line">
        <div className="bg-brand h-full rounded-full transition-all" style={{ width: `${Math.max(pct * 100, 2)}%` }} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {Math.round(pct * 100)}%{g.deadline && ` · by ${dmy(g.deadline)}`}
          {perMonth && ` · ${perMonth} per month to make it`}
        </span>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => { await addToSavingsGoal(g.id, amount); setAmount(""); router.refresh(); });
          }}
          className="flex gap-1"
        >
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="+ €" className="w-20 rounded-md border border-line bg-card px-2 py-1 outline-none" aria-label={`Add money to ${g.name}`} />
          <button disabled={pending || !amount} className="rounded-md border border-line px-2 hover:bg-card-hover disabled:opacity-40">
            Add
          </button>
        </form>
      </div>
    </li>
  );
}

function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({
    name: goal?.name ?? "",
    target: goal ? toInput(goal.target) : "",
    saved: goal ? toInput(goal.saved) : "",
    deadline: goal?.deadline ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title={goal ? "Edit savings goal" : "New savings goal"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveSavingsGoal({ id: goal?.id, ...f });
            if (res.error) setError(res.error);
            else {
              router.refresh();
              onClose();
            }
          });
        }}
        className="grid grid-cols-2 gap-3"
      >
        <label className={`${labelClass} col-span-2`}>
          Name
          <input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={`${inputClass} mt-1`} placeholder="Emergency fund" />
        </label>
        <label className={labelClass}>
          Target (€)
          <input inputMode="decimal" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Saved so far (€)
          <input inputMode="decimal" value={f.saved} onChange={(e) => setF({ ...f, saved: e.target.value })} className={`${inputClass} mt-1`} />
        </label>
        <label className={`${labelClass} col-span-2`}>
          Deadline (optional)
          <DateInput value={f.deadline} onChange={(v) => setF({ ...f, deadline: v })} className={`${inputClass} mt-1`} />
        </label>
        {error && <p className="col-span-2 text-sm text-danger">{error}</p>}
        <div className="col-span-2 flex justify-between pt-2">
          {goal ? (
            <button type="button" onClick={() => start(async () => { await deleteSavingsGoal(goal.id); router.refresh(); onClose(); })} className="flex items-center gap-1 text-sm text-muted hover:text-danger">
              <Trash2 size={15} /> Delete
            </button>
          ) : (
            <span />
          )}
          <button disabled={pending} className="bg-brand rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-60">
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ---------- TradingView chart ----------
/** Free TradingView widget. Futures (NQ1!) are not allowed in free widgets, so this shows the Nasdaq 100 CFD, which moves with NQ. */
export function TradingViewChart({ dark }: { dark: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    el.appendChild(widget);
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js";
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbol: "OANDA:NAS100USD",
      width: "100%",
      height: 220,
      locale: "en",
      dateRange: "1D",
      colorTheme: dark ? "dark" : "light",
      isTransparent: true,
      autosize: false,
      timezone: "Europe/Amsterdam",
    });
    el.appendChild(script);
  }, [dark]);
  return <div ref={ref} className="tradingview-widget-container min-h-[220px]" />;
}
