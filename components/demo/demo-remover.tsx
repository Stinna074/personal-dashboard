"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2 } from "lucide-react";
import { removeDemoAction } from "@/actions/demo";
import type { DemoGroup } from "@/lib/demo";

export function DemoRemover({ groups }: { groups: DemoGroup[] }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<Set<string>>(new Set(groups.filter((g) => g.defaultOn).map((g) => g.key)));
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<{ error?: string; backup?: string; removed?: number } | null>(null);
  const [pending, start] = useTransition();

  const toggle = (key: string) =>
    setChosen((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const total = groups.filter((g) => chosen.has(g.key)).reduce((s, g) => s + g.count, 0);

  if (result?.backup) {
    return (
      <div className="rounded-2xl bg-good/10 p-5 text-sm">
        <p className="flex items-center gap-2 font-semibold text-good">
          <Check size={16} /> Removed {result.removed} demo rows.
        </p>
        <p className="mt-2 text-muted">
          A backup from just before is saved as <code className="break-all">{result.backup}</code>. Demo data will not come back after an update.
        </p>
      </div>
    );
  }

  return (
    <div>
      <ul className="space-y-3">
        {groups.map((g) => (
          <li key={g.key}>
            <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors ${chosen.has(g.key) ? "border-accent bg-accent-soft/40" : "border-line hover:bg-card-hover"}`}>
              <input type="checkbox" checked={chosen.has(g.key)} onChange={() => toggle(g.key)} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{g.label}</span>
                  <span className="text-xs tabular-nums text-muted">{g.count} rows</span>
                </span>
                <span className="mt-0.5 block text-sm text-muted">{g.explain}</span>
                {g.sample.length > 0 && (
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {g.sample.slice(0, 8).map((s, i) => (
                      <span key={i} className="rounded-full bg-card-hover px-2 py-0.5 text-xs">
                        {s}
                      </span>
                    ))}
                    {g.sample.length > 8 && <span className="text-xs text-muted">+{g.sample.length - 8} more</span>}
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {!confirm ? (
          <button
            disabled={!total || pending}
            onClick={() => setConfirm(true)}
            className="bg-brand inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            <Trash2 size={15} /> Remove {total} demo rows
          </button>
        ) : (
          <>
            <span className="text-sm">Sure? A backup is made first.</span>
            <button
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await removeDemoAction([...chosen]);
                  setResult(res);
                  setConfirm(false);
                  router.refresh();
                })
              }
              className="inline-flex items-center gap-2 rounded-full bg-danger px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {pending ? "Removing…" : "Yes, remove"}
            </button>
            <button onClick={() => setConfirm(false)} className="rounded-full border border-line px-4 py-2 text-sm">
              Cancel
            </button>
          </>
        )}
      </div>
      {result?.error && <p className="mt-3 text-sm text-danger">{result.error}</p>}
    </div>
  );
}
