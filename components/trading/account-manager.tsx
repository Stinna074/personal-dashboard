"use client";

import { formatMoney } from "@/lib/format";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2, X } from "lucide-react";
import { addListItem, deleteAccount, deleteListItem, saveAccount, setAccountActive, type AccountInput } from "@/actions/trading";
import { Modal, inputClass, labelClass } from "@/components/modal";

type Account = {
  id: string;
  name: string;
  firm: string;
  plan: string | null;
  size: number;
  startBalance: number;
  dailyLossLimit: number | null;
  maxDrawdown: number;
  drawdownType: string;
  drawdownLockAt: number | null;
  active: boolean;
};

const TYPES = { eod_trailing: "End-of-day trailing", trailing: "Intraday trailing", static: "Static" } as const;
const usd = (v: number) => formatMoney(v, "USD", { decimals: 0 });

export function AccountManager({ accounts }: { accounts: Account[] }) {
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();

  return (
    <div>
      <ul className="divide-y divide-line">
        {accounts.map((a) => (
          <li key={a.id} className={`flex flex-wrap items-center gap-3 py-3 ${a.active ? "" : "opacity-60"}`}>
            <div className="min-w-0 flex-1">
              <div className="font-medium">
                {a.name} {!a.active && <span className="text-xs text-muted">(archived)</span>}
              </div>
              <div className="text-xs text-muted">
                {a.firm}
                {a.plan && ` ${a.plan}`}. Start {usd(a.startBalance)}, max drawdown {usd(a.maxDrawdown)} ({TYPES[a.drawdownType as keyof typeof TYPES] ?? a.drawdownType}
                {a.drawdownLockAt ? `, locks at ${usd(a.drawdownLockAt)}` : ""}), daily loss limit {a.dailyLossLimit ? usd(a.dailyLossLimit) : "none"}
              </div>
            </div>
            {confirm === a.id ? (
              <span className="text-sm">
                Delete account and all its trades?{" "}
                <button className="font-medium text-danger" onClick={() => start(async () => { await deleteAccount(a.id); setConfirm(null); router.refresh(); })}>
                  Delete
                </button>{" "}
                <button className="text-muted" onClick={() => setConfirm(null)}>
                  Cancel
                </button>
              </span>
            ) : (
              <span className="flex gap-1 text-muted">
                <button aria-label="Edit account" title="Edit" onClick={() => setEditing(a)} className="rounded-lg p-2 hover:bg-card-hover hover:text-fg">
                  <Pencil size={16} />
                </button>
                <button aria-label={a.active ? "Archive account" : "Restore account"} title={a.active ? "Archive (keeps trades)" : "Restore"} onClick={() => start(() => setAccountActive(a.id, !a.active))} className="rounded-lg p-2 hover:bg-card-hover hover:text-fg">
                  {a.active ? <Archive size={16} /> : <ArchiveRestore size={16} />}
                </button>
                <button aria-label="Delete account" title="Delete" onClick={() => setConfirm(a.id)} className="rounded-lg p-2 hover:bg-card-hover hover:text-danger">
                  <Trash2 size={16} />
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <button onClick={() => setEditing("new")} className="mt-3 flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm text-muted hover:bg-card-hover hover:text-fg">
        <Plus size={16} /> Add account
      </button>
      {editing && <AccountForm account={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState<AccountInput>({
    id: account?.id,
    name: account?.name ?? "",
    firm: account?.firm ?? "",
    plan: account?.plan ?? "",
    size: account?.size ?? 25000,
    startBalance: account?.startBalance ?? 25000,
    dailyLossLimit: account?.dailyLossLimit ?? "",
    maxDrawdown: account?.maxDrawdown ?? 1000,
    drawdownType: (account?.drawdownType as AccountInput["drawdownType"]) ?? "eod_trailing",
    drawdownLockAt: account?.drawdownLockAt ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof AccountInput, v: string) => setF((x) => ({ ...x, [k]: v }));

  return (
    <Modal title={account ? "Edit account" : "New account"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveAccount(f);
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
          <input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. 50K evaluation #1" className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Firm
          <input value={f.firm} onChange={(e) => set("firm", e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Plan
          <input value={f.plan ?? ""} onChange={(e) => set("plan", e.target.value)} placeholder="25K Flex" className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Account size ($)
          <input inputMode="numeric" value={f.size} onChange={(e) => set("size", e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Start balance ($)
          <input inputMode="numeric" value={f.startBalance} onChange={(e) => set("startBalance", e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Max drawdown ($)
          <input inputMode="numeric" value={f.maxDrawdown} onChange={(e) => set("maxDrawdown", e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Drawdown type
          <select value={f.drawdownType} onChange={(e) => set("drawdownType", e.target.value)} className={`${inputClass} mt-1`}>
            {Object.entries(TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Drawdown locks at ($)
          <input inputMode="numeric" value={f.drawdownLockAt ?? ""} onChange={(e) => set("drawdownLockAt", e.target.value)} placeholder="optional, e.g. 25100" className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Daily loss limit ($)
          <input inputMode="numeric" value={f.dailyLossLimit ?? ""} onChange={(e) => set("dailyLossLimit", e.target.value)} placeholder="empty = none" className={`${inputClass} mt-1`} />
        </label>
        {error && <p className="col-span-2 text-sm text-danger">{error}</p>}
        <div className="col-span-2 mt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-card-hover">
            Cancel
          </button>
          <button disabled={pending} className="bg-brand rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-60">
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Editable list of setups or mistakes. */
export function ListManager({ kind, items }: { kind: "setup" | "mistake"; items: { id: string; name: string }[] }) {
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((i) => (
          <span key={i.id} className="flex items-center gap-1 rounded-full border border-line py-1 pl-3 pr-1.5 text-xs">
            {i.name}
            <button
              aria-label={`Delete ${i.name}`}
              onClick={() => start(async () => { await deleteListItem(kind, i.id); router.refresh(); })}
              className="-my-1 grid size-7 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-danger"
            >
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            await addListItem(kind, name);
            setName("");
            router.refresh();
          });
        }}
        className="mt-3 flex gap-2"
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "setup" ? "New setup" : "New mistake"} aria-label={kind === "setup" ? "New setup name" : "New mistake name"} className={inputClass} />
        <button disabled={pending || !name.trim()} className="bg-brand rounded-lg px-3 text-sm disabled:opacity-50">
          Add
        </button>
      </form>
    </div>
  );
}
