"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
import { deleteAllData } from "@/actions/preferences";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { pillSecondary } from "@/components/ui";

const CSV_TABLES: [string, string][] = [
  ["tasks", "Tasks"],
  ["habitLogs", "Habit check-ins"],
  ["dailyNotes", "Journal, sleep, mood"],
  ["transactions", "Transactions"],
  ["people", "People"],
  ["lifeAdmin", "Life admin dates"],
  ["reading", "Reading & learning"],
  ["notes", "Notes"],
  ["noteItems", "List items"],
  ["trades", "Trades"],
  ["healthMetrics", "Apple Health data"],
  ["focusSessions", "Focus blocks"],
];

export function DataSettings() {
  const [table, setTable] = useState("tasks");
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-medium">Export</h3>
        <p className="mt-0.5 text-xs text-muted">Your data belongs to you. Download everything as one file, or one part as a spreadsheet. Passwords and keys are never included.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <a href="/api/export" download className={pillSecondary}>
            <Download size={15} /> Everything (JSON)
          </a>
          <label className="sr-only" htmlFor="csv-table">Part to export as a spreadsheet</label>
          <select id="csv-table" value={table} onChange={(e) => setTable(e.target.value)} className={`${inputClass} w-auto`}>
            {CSV_TABLES.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <a href={`/api/export?format=csv&table=${table}`} download className={pillSecondary}>
            <Download size={15} /> Spreadsheet (CSV)
          </a>
        </div>
      </div>
      <div className="border-t border-line pt-4">
        <h3 className="text-sm font-medium">Start over</h3>
        <p className="mt-0.5 text-xs text-muted">Deletes everything in the dashboard. A full safety copy is saved in your backup folder first, so it can be restored.</p>
        <button onClick={() => setConfirming(true)} className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-danger/40 px-4 py-1.5 text-sm text-danger hover:bg-danger/10">
          <Trash2 size={15} /> Delete all my data
        </button>
      </div>
      {confirming && <DeleteAll onClose={() => setConfirming(false)} />}
    </div>
  );
}

function DeleteAll({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Modal title="Delete all your data?" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await deleteAllData(text);
            if (res.error) return setError(res.error);
            router.replace("/welcome");
            router.refresh();
          });
        }}
      >
        <p className="text-sm">
          This removes all tasks, habits, notes, people, money, goals, trades and settings. Your login password stays. A safety copy is saved first.
        </p>
        <label className="block">
          <span className={labelClass}>Type DELETE to confirm</span>
          <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" className={`${inputClass} mt-1`} />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={pending || text.trim().toUpperCase() !== "DELETE"} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-danger px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            <Trash2 size={15} /> {pending ? "Deleting…" : "Delete everything"}
          </button>
          <button type="button" onClick={onClose} className={pillSecondary}>
            Keep my data
          </button>
        </div>
      </form>
    </Modal>
  );
}
