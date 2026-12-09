"use client";

import { DateInput } from "@/components/date-input";
import { useState, useTransition } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { addListItem, saveTrade, type TradeInput } from "@/actions/trading";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { TIME_ZONE } from "@/lib/dates";

export type Option = { id: string; name: string };
export type TradeRow = {
  id: string;
  day: string;
  time: string | null;
  accountId: string;
  instrument: string;
  direction: string;
  setupId: string | null;
  entry: number | null;
  exit: number | null;
  contracts: number;
  pnl: number;
  rMultiple: number | null;
  screenshot: string | null;
  emotions: string | null;
  ruleBroken: boolean;
  notes: string | null;
  mistakeIds: string[];
};

const EMOTIONS = ["Calm", "Confident", "Patient", "FOMO", "Fear", "Greedy", "Revenge", "Bored", "Tired"];

function nowTime() {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
}

export function TradeForm({
  trade,
  today,
  accounts,
  setups: initialSetups,
  mistakes: initialMistakes,
  onClose,
}: {
  trade?: TradeRow;
  today: string;
  accounts: Option[];
  setups: Option[];
  mistakes: Option[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [setups, setSetups] = useState(initialSetups);
  const [mistakes, setMistakes] = useState(initialMistakes);
  const [f, setF] = useState({
    day: trade?.day ?? today,
    time: trade?.time ?? nowTime(),
    accountId: trade?.accountId ?? accounts[0]?.id ?? "",
    instrument: (trade?.instrument ?? "MNQ") as "NQ" | "MNQ",
    direction: (trade?.direction ?? "long") as "long" | "short",
    setupId: trade?.setupId ?? "",
    entry: trade?.entry?.toString() ?? "",
    exit: trade?.exit?.toString() ?? "",
    contracts: trade?.contracts.toString() ?? "1",
    pnl: trade?.pnl.toString() ?? "",
    rMultiple: trade?.rMultiple?.toString() ?? "",
    screenshot: trade?.screenshot ?? "",
    emotions: trade?.emotions ?? "",
    ruleBroken: trade?.ruleBroken ?? false,
    notes: trade?.notes ?? "",
    mistakeIds: trade?.mistakeIds ?? [],
  });
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [newSetup, setNewSetup] = useState("");
  const [newMistake, setNewMistake] = useState("");
  const [pending, start] = useTransition();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const dec = (v: string) => v.replace(",", ".");

  // Live estimate of the P&L from the prices (before fees).
  const estimate =
    f.entry && f.exit && !Number.isNaN(Number(dec(f.entry))) && !Number.isNaN(Number(dec(f.exit)))
      ? (f.direction === "long" ? Number(dec(f.exit)) - Number(dec(f.entry)) : Number(dec(f.entry)) - Number(dec(f.exit))) *
        (f.instrument === "NQ" ? 20 : 2) *
        (Number(f.contracts) || 1)
      : null;

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/uploads", { method: "POST", body });
    const json = await res.json();
    setUploading(false);
    if (!res.ok) setError(json.error ?? "Upload failed");
    else set("screenshot", json.file);
  }

  function toggleEmotion(e: string) {
    const list = f.emotions ? f.emotions.split(", ").filter(Boolean) : [];
    set("emotions", (list.includes(e) ? list.filter((x) => x !== e) : [...list, e]).join(", "));
  }

  function toggleMistake(id: string) {
    const next = f.mistakeIds.includes(id) ? f.mistakeIds.filter((x) => x !== id) : [...f.mistakeIds, id];
    setF((x) => ({ ...x, mistakeIds: next, ruleBroken: next.length > 0 ? true : x.ruleBroken }));
  }

  function addItem(kind: "setup" | "mistake") {
    const name = kind === "setup" ? newSetup : newMistake;
    start(async () => {
      const res = await addListItem(kind, name);
      if (res.error || !res.id) return setError(res.error ?? "Could not add");
      const item = { id: res.id, name: res.name! };
      if (kind === "setup") {
        setSetups((s) => (s.some((x) => x.id === item.id) ? s : [...s, item]));
        set("setupId", item.id);
        setNewSetup("");
      } else {
        setMistakes((s) => (s.some((x) => x.id === item.id) ? s : [...s, item]));
        if (!f.mistakeIds.includes(item.id)) toggleMistake(item.id);
        setNewMistake("");
      }
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const input: TradeInput = {
        ...f,
        id: trade?.id,
        entry: dec(f.entry),
        exit: dec(f.exit),
        pnl: dec(f.pnl),
        rMultiple: dec(f.rMultiple),
        setupId: f.setupId || null,
      };
      const res = await saveTrade(input);
      if (res.error) setError(res.error);
      else {
        router.refresh();
        onClose();
      }
    });
  }

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1 text-xs transition-colors ${active ? "bg-brand font-medium" : "border border-line text-muted hover:bg-card-hover hover:text-fg"}`;

  return (
    <Modal title={trade ? "Edit trade" : "New trade"} onClose={onClose} wide>
      <form onSubmit={submit} onPaste={(e) => e.clipboardData.files[0] && upload(e.clipboardData.files[0])} className="space-y-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className={labelClass}>
            Date
            <DateInput value={f.day} max={today} onChange={(v) => set("day", v)} className={`${inputClass} mt-1`} />
          </label>
          <label className={labelClass}>
            Time
            <input type="time" value={f.time} onChange={(e) => set("time", e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className={`${labelClass} col-span-2`}>
            Account
            <select value={f.accountId} onChange={(e) => set("accountId", e.target.value)} className={`${inputClass} mt-1`}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-4">
          <div>
            <div className={labelClass}>Instrument</div>
            <div className="mt-1 flex gap-1.5">
              {(["MNQ", "NQ"] as const).map((i) => (
                <button type="button" key={i} onClick={() => set("instrument", i)} className={chip(f.instrument === i)}>
                  {i}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className={labelClass}>Direction</div>
            <div className="mt-1 flex gap-1.5">
              {(["long", "short"] as const).map((d) => (
                <button type="button" key={d} onClick={() => set("direction", d)} className={chip(f.direction === d)}>
                  {d === "long" ? "Long" : "Short"}
                </button>
              ))}
            </div>
          </div>
          <label className={`${labelClass} min-w-48 flex-1`}>
            Setup
            <div className="mt-1 flex gap-1.5">
              <select value={f.setupId} onChange={(e) => set("setupId", e.target.value)} className={inputClass}>
                <option value="">No setup</option>
                {setups.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </label>
          <label className={labelClass}>
            New setup
            <div className="mt-1 flex gap-1.5">
              <input value={newSetup} onChange={(e) => setNewSetup(e.target.value)} placeholder="e.g. Silver Bullet" className={`${inputClass} w-36`} />
              <button type="button" onClick={() => addItem("setup")} disabled={!newSetup.trim()} className="rounded-lg border border-line px-2 text-xs text-muted hover:text-fg disabled:opacity-40">
                Add
              </button>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <label className={labelClass}>
            Entry
            <input inputMode="decimal" value={f.entry} onChange={(e) => set("entry", e.target.value)} className={`${inputClass} mt-1`} placeholder="21450,25" />
          </label>
          <label className={labelClass}>
            Exit
            <input inputMode="decimal" value={f.exit} onChange={(e) => set("exit", e.target.value)} className={`${inputClass} mt-1`} placeholder="21480" />
          </label>
          <label className={labelClass}>
            Contracts
            <input inputMode="numeric" value={f.contracts} onChange={(e) => set("contracts", e.target.value.replace(/\D/g, ""))} className={`${inputClass} mt-1`} />
          </label>
          <label className={labelClass}>
            P&L ($)
            <input
              inputMode="decimal"
              value={f.pnl}
              onChange={(e) => set("pnl", e.target.value)}
              className={`${inputClass} mt-1`}
              placeholder={estimate !== null ? estimate.toFixed(2).replace(".", ",") : "-120"}
            />
          </label>
          <label className={labelClass}>
            R-multiple
            <input inputMode="decimal" value={f.rMultiple} onChange={(e) => set("rMultiple", e.target.value)} className={`${inputClass} mt-1`} placeholder="2" />
          </label>
        </div>
        {estimate !== null && !f.pnl && (
          <p className="-mt-3 text-xs text-muted">
            Leave P&L empty to use ${estimate.toFixed(2).replace(".", ",")} from your prices (before fees), or type your real net P&L.
          </p>
        )}

        <div>
          <div className={labelClass}>Emotions</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {EMOTIONS.map((e) => (
              <button type="button" key={e} onClick={() => toggleEmotion(e)} className={chip(f.emotions.split(", ").includes(e))}>
                {e}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <div className={labelClass}>Mistakes</div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={f.ruleBroken} onChange={(e) => set("ruleBroken", e.target.checked)} />
              Rule broken
            </label>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {mistakes.map((m) => (
              <button type="button" key={m.id} onClick={() => toggleMistake(m.id)} className={chip(f.mistakeIds.includes(m.id))}>
                {m.name}
              </button>
            ))}
            <span className="flex gap-1">
              <input value={newMistake} onChange={(e) => setNewMistake(e.target.value)} placeholder="New mistake" aria-label="New mistake name" className="w-32 rounded-full border border-line bg-card px-3 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-accent/40" />
              <button type="button" onClick={() => addItem("mistake")} disabled={!newMistake.trim()} className="rounded-full border border-line px-2 text-xs text-muted disabled:opacity-40">
                Add
              </button>
            </span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className={labelClass}>
            Notes
            <textarea value={f.notes} onChange={(e) => set("notes", e.target.value)} rows={4} className={`${inputClass} mt-1 resize-y`} placeholder="Bias, entry reason, what you'd do differently…" />
          </label>
          <div>
            <div className={labelClass}>Screenshot</div>
            {f.screenshot ? (
              <div className="relative mt-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/uploads/${f.screenshot}`} alt="Trade screenshot" className="max-h-32 w-full rounded-lg border border-line object-cover" />
                <button type="button" onClick={() => set("screenshot", "")} aria-label="Remove screenshot" className="absolute right-2 top-2 rounded-lg bg-black/60 p-1.5 text-white">
                  <Trash2 size={14} />
                </button>
              </div>
            ) : (
              <label className="mt-1 flex h-[104px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line text-sm text-muted hover:bg-card-hover">
                {uploading ? <Loader2 className="motion-safe:animate-spin" size={20} /> : <ImagePlus size={20} />}
                {uploading ? "Uploading…" : "Choose an image (or paste with Ctrl+V)"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
            )}
          </div>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-card-hover">
            Cancel
          </button>
          <button disabled={pending || uploading} className="bg-brand rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-60">
            {pending ? "Saving…" : "Save trade"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
