"use client";

import { DateInput } from "@/components/date-input";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, FileText, Pencil, Plus, Trash2, X } from "lucide-react";
import { deleteContentAccount, deleteContentItem, moveContentItem, saveContentAccount, saveContentItem, type Stage } from "@/actions/business";
import { Modal, inputClass, labelClass } from "@/components/modal";

export type ContentItemView = {
  id: string;
  title: string;
  accountId: string | null;
  stage: Stage;
  script: string | null;
  plannedDay: string | null;
  postedDay: string | null;
};
type Account = { id: string; name: string; handle: string | null };

const STAGES: { key: Stage; label: string; color: string }[] = [
  { key: "idea", label: "Idea", color: "var(--c1)" },
  { key: "script", label: "Script", color: "var(--c2)" },
  { key: "filmed", label: "Filmed", color: "var(--c3)" },
  { key: "posted", label: "Posted", color: "var(--good)" },
];
const dmy = (d: string) => d.split("-").reverse().join("-");

export function ContentBoard({ items: initial, accounts, today }: { items: ContentItemView[]; accounts: Account[]; today: string }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  const [filter, setFilter] = useState<string>("all");
  const [editing, setEditing] = useState<ContentItemView | "new" | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<Stage | null>(null);
  const [manageAccounts, setManageAccounts] = useState(false);
  const [, start] = useTransition();
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setItems(initial);
  }

  const visible = items.filter((i) => filter === "all" || (filter === "none" ? !i.accountId : i.accountId === filter));
  const accountName = (id: string | null) => accounts.find((a) => a.id === id)?.name;

  function move(id: string, stage: Stage) {
    setItems((list) => list.map((i) => (i.id === id ? { ...i, stage, postedDay: stage === "posted" ? (i.postedDay ?? today) : null } : i)));
    start(async () => {
      await moveContentItem(id, stage);
      router.refresh();
    });
  }

  const chip = (on: boolean) =>
    `rounded-full px-3 py-1 text-xs transition-colors ${on ? "bg-brand font-medium" : "border border-line text-muted hover:bg-card-hover hover:text-fg"}`;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <button onClick={() => setFilter("all")} className={chip(filter === "all")}>
          All accounts
        </button>
        {accounts.map((a) => (
          <button key={a.id} onClick={() => setFilter(a.id)} className={chip(filter === a.id)}>
            {a.name}
          </button>
        ))}
        {items.some((i) => !i.accountId) && accounts.length > 0 && (
          <button onClick={() => setFilter("none")} className={chip(filter === "none")}>
            No account
          </button>
        )}
        <button onClick={() => setManageAccounts(true)} className="ml-1 min-h-8 text-xs text-accent hover:underline">
          {accounts.length ? "Edit accounts" : "+ Add a TikTok account"}
        </button>
        <button onClick={() => setEditing("new")} className="bg-brand ml-auto flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium">
          <Plus size={15} /> New video
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STAGES.map((s, si) => {
          const list = visible.filter((i) => i.stage === s.key);
          return (
            <div
              key={s.key}
              onDragOver={(e) => {
                e.preventDefault();
                setOverStage(s.key);
              }}
              onDragLeave={() => setOverStage(null)}
              onDrop={() => {
                if (dragId) move(dragId, s.key);
                setDragId(null);
                setOverStage(null);
              }}
              className={`min-h-40 rounded-xl border p-3 transition-colors ${overStage === s.key ? "border-accent bg-accent-soft/50" : "border-line bg-card-hover/30"}`}
            >
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <span className="size-2.5 rounded-full" style={{ background: s.color }} />
                {s.label}
                <span className="ml-auto rounded-full bg-line px-2 text-xs font-medium text-muted">{list.length}</span>
              </div>
              <ul className="space-y-2">
                {list.map((i) => (
                  <li
                    key={i.id}
                    draggable
                    onDragStart={() => setDragId(i.id)}
                    onDragEnd={() => setDragId(null)}
                    className={`group cursor-grab rounded-lg border border-line bg-card p-3 text-sm shadow-sm active:cursor-grabbing ${dragId === i.id ? "opacity-50" : ""}`}
                  >
                    <div className="font-medium">{i.title}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      {accountName(i.accountId) && <span className="rounded bg-line px-1.5 py-0.5">{accountName(i.accountId)}</span>}
                      {i.stage === "posted" && i.postedDay ? (
                        <span>Posted {dmy(i.postedDay)}</span>
                      ) : (
                        i.plannedDay && (
                          <span className={`flex items-center gap-1 ${i.plannedDay < today ? "text-danger" : ""}`}>
                            <CalendarDays size={12} /> {dmy(i.plannedDay)}
                          </span>
                        )
                      )}
                      {i.script && <FileText size={13} aria-label="Has a script" className="text-muted" />}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-muted">
                      <span className="flex gap-0.5">
                        <button aria-label="Move back" disabled={si === 0} onClick={() => move(i.id, STAGES[si - 1].key)} className="grid size-8 place-items-center rounded-full hover:bg-card-hover hover:text-fg disabled:opacity-30">
                          <ChevronLeft size={15} />
                        </button>
                        <button aria-label="Move forward" disabled={si === STAGES.length - 1} onClick={() => move(i.id, STAGES[si + 1].key)} className="grid size-8 place-items-center rounded-full hover:bg-card-hover hover:text-fg disabled:opacity-30">
                          <ChevronRight size={15} />
                        </button>
                      </span>
                      <button aria-label="Edit video" onClick={() => setEditing(i)} className="grid size-8 place-items-center rounded-full hover:bg-card-hover hover:text-fg">
                        <Pencil size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {editing && <ItemForm item={editing === "new" ? undefined : editing} accounts={accounts} onClose={() => setEditing(null)} />}
      {manageAccounts && <AccountsForm accounts={accounts} onClose={() => setManageAccounts(false)} />}
    </div>
  );
}

function ItemForm({ item, accounts, onClose }: { item?: ContentItemView; accounts: Account[]; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({
    title: item?.title ?? "",
    accountId: item?.accountId ?? accounts[0]?.id ?? "",
    stage: item?.stage ?? ("idea" as Stage),
    script: item?.script ?? "",
    plannedDay: item?.plannedDay ?? "",
    postedDay: item?.postedDay ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  return (
    <Modal title={item ? "Edit video" : "New video"} onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveContentItem({ id: item?.id, ...f, stage: f.stage as Stage });
            if (res.error) setError(res.error);
            else {
              router.refresh();
              onClose();
            }
          });
        }}
        className="space-y-4"
      >
        <label className={labelClass}>
          Title / hook
          <input autoFocus value={f.title} onChange={(e) => set("title", e.target.value)} className={`${inputClass} mt-1`} placeholder="3 mistakes I made in my first prop challenge" />
        </label>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className={labelClass}>
            Account
            <select value={f.accountId} onChange={(e) => set("accountId", e.target.value)} className={`${inputClass} mt-1`}>
              <option value="">No account</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Stage
            <select value={f.stage} onChange={(e) => set("stage", e.target.value)} className={`${inputClass} mt-1`}>
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Planned for
            <DateInput value={f.plannedDay} onChange={(v) => set("plannedDay", v)} className={`${inputClass} mt-1`} />
          </label>
          {f.stage === "posted" && (
            <label className={labelClass}>
              Posted on
              <DateInput value={f.postedDay} onChange={(v) => set("postedDay", v)} className={`${inputClass} mt-1`} />
            </label>
          )}
        </div>
        <label className={labelClass}>
          Script
          <textarea value={f.script} onChange={(e) => set("script", e.target.value)} rows={8} className={`${inputClass} mt-1 resize-y`} placeholder={"Hook:\nPoint 1:\nPoint 2:\nCall to action:"} />
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex items-center justify-between gap-2">
          {item ? (
            confirm ? (
              <span className="text-sm">
                Delete this video?{" "}
                <button type="button" className="font-medium text-danger" onClick={() => start(async () => { await deleteContentItem(item.id); router.refresh(); onClose(); })}>
                  Delete
                </button>{" "}
                <button type="button" className="text-muted" onClick={() => setConfirm(false)}>
                  Cancel
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirm(true)} className="flex items-center gap-1 text-sm text-muted hover:text-danger">
                <Trash2 size={15} /> Delete
              </button>
            )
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

function AccountsForm({ accounts, onClose }: { accounts: Account[]; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [pending, start] = useTransition();
  return (
    <Modal title="TikTok accounts" onClose={onClose}>
      <ul className="mb-4 divide-y divide-line">
        {accounts.length === 0 && <li className="py-2 text-sm text-muted">No accounts yet.</li>}
        {accounts.map((a) => (
          <AccountRow key={a.id} account={a} />
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            await saveContentAccount({ name, handle });
            setName("");
            setHandle("");
            router.refresh();
          });
        }}
        className="flex gap-2"
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Account name" className={inputClass} />
        <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@handle" className={`${inputClass} w-36`} />
        <button disabled={pending || !name.trim()} className="bg-brand rounded-lg px-3 text-sm disabled:opacity-50">
          Add
        </button>
      </form>
    </Modal>
  );
}

function AccountRow({ account }: { account: Account }) {
  const router = useRouter();
  const [name, setName] = useState(account.name);
  const [handle, setHandle] = useState(account.handle ?? "");
  const [, start] = useTransition();
  const save = () => start(async () => { await saveContentAccount({ id: account.id, name, handle }); router.refresh(); });
  return (
    <li className="flex items-center gap-2 py-2">
      <input value={name} onChange={(e) => setName(e.target.value)} onBlur={save} className={inputClass} aria-label="Account name" />
      <input value={handle} onChange={(e) => setHandle(e.target.value)} onBlur={save} className={`${inputClass} w-36`} placeholder="@handle" aria-label="Handle" />
      <button aria-label="Delete account" onClick={() => start(async () => { await deleteContentAccount(account.id); router.refresh(); })} className="rounded p-1.5 text-muted hover:text-danger">
        <X size={16} />
      </button>
    </li>
  );
}
