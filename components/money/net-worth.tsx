"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteNetWorthItem, saveNetWorthItem } from "@/actions/net-worth";
import { LineChart } from "@/components/charts/line-chart";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { pillPrimary, pillSecondary } from "@/components/ui";
import { eur } from "@/lib/dates";

const monthShort = (m: string) => new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${m}-01T12:00:00Z`));

export type NetWorthPartView = { id: string; name: string; kind: "asset" | "debt"; value: number; auto: boolean; href?: string; note?: string | null };

export function NetWorthCard({ parts, assets, debts, total, history }: { parts: NetWorthPartView[]; assets: number; debts: number; total: number; history: { month: string; total: number }[] }) {
  const [editing, setEditing] = useState<NetWorthPartView | "asset" | "debt" | null>(null);
  const owned = parts.filter((p) => p.kind === "asset");
  const owed = parts.filter((p) => p.kind === "debt");

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-brand px-3 py-2">
          <dt className="text-xs opacity-75">Net worth</dt>
          <dd className="figure text-lg">{eur(total)}</dd>
        </div>
        <div className="rounded-2xl bg-card-hover px-3 py-2">
          <dt className="text-xs text-muted">You own</dt>
          <dd className="figure text-lg">{eur(assets)}</dd>
        </div>
        <div className="rounded-2xl bg-card-hover px-3 py-2">
          <dt className="text-xs text-muted">You owe</dt>
          <dd className="figure text-lg">{eur(debts)}</dd>
        </div>
      </dl>

      {history.length >= 2 && (
        <LineChart unit="eur" color="var(--c2)" ariaLabel="Net worth per month" points={history.map((h) => ({ label: monthShort(h.month), value: h.total }))} />
      )}

      {parts.length === 0 ? (
        <p className="text-sm text-muted">
          Add what you own (bank accounts, a car) and what you owe (a study loan, a mortgage). Savings goals and your portfolio are counted by themselves. Each month is saved, so you see the line grow.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
          <PartList title="You own" parts={owned} onEdit={setEditing} />
          <PartList title="You owe" parts={owed} onEdit={setEditing} empty="No debts added." />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setEditing("asset")} className={pillSecondary}>
          <Plus size={15} /> Something you own
        </button>
        <button onClick={() => setEditing("debt")} className={pillSecondary}>
          <Plus size={15} /> Something you owe
        </button>
      </div>
      {editing && <PartForm part={typeof editing === "string" ? null : editing} kind={typeof editing === "string" ? editing : editing.kind} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PartList({ title, parts, onEdit, empty }: { title: string; parts: NetWorthPartView[]; onEdit: (p: NetWorthPartView) => void; empty?: string }) {
  return (
    <div>
      <h3 className="label-text">{title}</h3>
      {parts.length === 0 ? (
        <p className="mt-1 text-sm text-muted">{empty ?? "Nothing yet."}</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {parts.map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-1.5 text-sm">
              <span className="min-w-0 flex-1 truncate">
                {p.name}
                {p.auto && <span className="ml-1.5 text-xs text-muted">(automatic)</span>}
              </span>
              <span className="tabular-nums">{eur(p.value)}</span>
              {p.auto ? (
                <Link href={p.href ?? "/money"} aria-label={`Open ${p.name}`} className="grid size-9 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg">
                  <ArrowRight size={14} />
                </Link>
              ) : (
                <button onClick={() => onEdit(p)} aria-label={`Edit ${p.name}`} className="grid size-9 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg">
                  <Pencil size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PartForm({ part, kind, onClose }: { part: NetWorthPartView | null; kind: "asset" | "debt"; onClose: () => void }) {
  const [f, setF] = useState({ name: part?.name ?? "", value: part ? String(part.value).replace(".", ",") : "", note: part?.note ?? "", kind });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Modal title={part ? `Edit ${part.name}` : kind === "asset" ? "Something you own" : "Something you owe"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveNetWorthItem({ id: part?.id, ...f });
            if (res.error) return setError(res.error);
            onClose();
            router.refresh();
          });
        }}
      >
        <label className="block">
          <span className={labelClass}>Name</span>
          <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus placeholder={kind === "asset" ? "e.g. Bank account, car, crypto" : "e.g. Study loan (DUO), mortgage"} className={`${inputClass} mt-1`} />
        </label>
        <label className="block">
          <span className={labelClass}>{kind === "asset" ? "What it's worth now" : "What you still owe"}</span>
          <input inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} placeholder="€ 0,00" className={`${inputClass} mt-1`} />
          <span className="mt-1 block text-xs text-muted">Update it now and then. Each month keeps its latest number.</span>
        </label>
        <label className="block">
          <span className={labelClass}>Note (optional)</span>
          <input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className={`${inputClass} mt-1`} />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={pending} className={pillPrimary}>
            Save
          </button>
          <button type="button" onClick={onClose} className={pillSecondary}>
            Cancel
          </button>
          {part && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (confirm(`Remove "${part.name}"?`)) start(async () => { await deleteNetWorthItem(part.id); onClose(); router.refresh(); });
              }}
              className="ml-auto inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-danger"
            >
              <Trash2 size={14} /> Remove
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
