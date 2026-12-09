"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp, X } from "lucide-react";
import { deleteCategoryRule, importBankRows, previewBankFile, type ImportRow } from "@/actions/bank";
import { Modal, inputClass } from "@/components/modal";
import { pillPrimary, pillSecondary } from "@/components/ui";
import { eur } from "@/lib/dates";

type Category = { id: string; name: string; kind: string };
type Rule = { id: string; match: string; category: string | null };

const dmy = (d: string) => d.split("-").reverse().join("-");
const WHY: Record<ImportRow["why"], string> = {
  remembered: "Remembered",
  fixed: "Fixed cost",
  guess: "Guess",
  none: "Pick one",
  skip: "Skipped before",
};

/** "" = not chosen yet, "skip" = don't import, otherwise a category id. */
function changeRow(x: ImportRow, v: string): ImportRow {
  if (v === "") return { ...x, categoryId: null, why: "none" };
  if (v === "skip") return { ...x, categoryId: null, why: x.why === "skip" ? "skip" : "guess" };
  return { ...x, categoryId: v, why: x.why === "fixed" ? "fixed" : "guess" };
}

/** Bank files are often in the old Windows encoding: try UTF-8 first, otherwise Windows-1252. */
async function readText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

export function BankImport({ categories, rules }: { categories: Category[]; rules: Rule[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setInfo(null);
    start(async () => {
      const res = await previewBankFile(await readText(file));
      if (input.current) input.current.value = "";
      if (res.error) return setError(res.error);
      if (!res.rows.length) return setInfo(`Everything in this file is already imported (${res.already} lines).`);
      setRows(res.rows);
      if (res.already) setInfo(`${res.already} line${res.already === 1 ? " was" : "s were"} already imported and left out.`);
    });
  }

  const toImport = rows?.filter((r) => r.categoryId) ?? [];
  const missing = rows?.filter((r) => r.why === "none" && !r.categoryId).length ?? 0;

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
        <li>
          In ABN AMRO Internet Banking open your account and choose <span className="font-medium text-fg">Download transactions</span>.
        </li>
        <li>
          Pick a period and the format <span className="font-medium text-fg">TXT</span>, then download.
        </li>
        <li>Choose that file here. You check every line before anything is saved.</li>
      </ol>
      <input ref={input} type="file" accept=".txt,.tab,.csv,text/plain" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <button type="button" disabled={pending} onClick={() => input.current?.click()} className={pillPrimary}>
        <FileUp size={15} /> {pending && !rows ? "Reading…" : "Choose ABN AMRO file"}
      </button>
      {error && <p className="text-sm text-danger">{error}</p>}
      {info && !rows && <p className="text-sm text-muted">{info}</p>}
      <p className="text-xs text-muted">The file is read on your PC only. Importing the same period twice adds nothing.</p>

      {rules.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-xs text-muted">Remembered categories ({rules.length})</summary>
          <ul className="mt-2 max-h-56 divide-y divide-line overflow-y-auto">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1 truncate">{r.match}</span>
                <span className="text-xs text-muted">{r.category ?? "Always skip"}</span>
                <button
                  type="button"
                  aria-label={`Forget ${r.match}`}
                  onClick={() => start(async () => { await deleteCategoryRule(r.id); router.refresh(); })}
                  className="-my-1 grid size-7 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-danger"
                >
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {rows && (
        <Modal title={`Check ${rows.length} transaction${rows.length === 1 ? "" : "s"}`} wide onClose={() => setRows(null)}>
          {info && <p className="mb-3 text-sm text-muted">{info}</p>}
          <p className="mb-3 text-sm text-muted">
            Change a category where needed. Your choice is remembered for that shop or person next time. Pick <span className="font-medium text-fg">Skip</span> for transfers between your own accounts.
          </p>
          <div className="max-h-[55vh] overflow-y-auto pr-1">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-bg text-left text-xs text-muted">
                <tr>
                  <th className="py-2 pr-2 font-medium">Date</th>
                  <th className="py-2 pr-2 font-medium">Who</th>
                  <th className="py-2 pr-2 text-right font-medium">Amount</th>
                  <th className="py-2 font-medium">Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r, i) => {
                  const own = categories.filter((c) => c.kind === (r.amount < 0 ? "expense" : "income"));
                  return (
                    <tr key={r.key}>
                      <td className="py-2 pr-2 align-top tabular-nums whitespace-nowrap">{dmy(r.day)}</td>
                      <td className="py-2 pr-2 align-top">
                        <div className="font-medium">{r.counterparty}</div>
                        {r.description && <div className="max-w-72 truncate text-xs text-muted">{r.description}</div>}
                      </td>
                      <td className={`py-2 pr-2 text-right align-top tabular-nums whitespace-nowrap ${r.amount < 0 ? "" : "text-good"}`}>
                        {r.amount < 0 ? `−${eur(-r.amount)}` : `+${eur(r.amount)}`}
                      </td>
                      <td className="py-2 align-top">
                        <select
                          value={r.categoryId ?? (r.why === "none" ? "" : "skip")}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRows(rows.map((x, j) => (j === i ? changeRow(x, v) : x)));
                          }}
                          className={`${inputClass} py-1.5`}
                          aria-label={`Category for ${r.counterparty}`}
                        >
                          {r.why === "none" && !r.categoryId && <option value="">Pick a category…</option>}
                          {own.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                          <option value="skip">Skip (don&apos;t import)</option>
                        </select>
                        <div className="mt-0.5 text-[11px] text-muted">{r.fixedCost ? `Pays fixed cost "${r.fixedCost}"` : WHY[r.why]}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              disabled={pending || missing > 0}
              onClick={() =>
                start(async () => {
                  const res = await importBankRows(rows);
                  setRows(null);
                  setInfo(`Imported ${res.added} new, matched ${res.linked} to fixed costs, skipped ${res.skipped}.`);
                  router.refresh();
                })
              }
              className={pillPrimary}
            >
              Import {toImport.length}
            </button>
            <button type="button" onClick={() => setRows(null)} className={pillSecondary}>
              Cancel
            </button>
            {missing > 0 && <span className="text-sm text-muted">Pick a category or Skip for {missing} more line{missing === 1 ? "" : "s"}.</span>}
          </div>
        </Modal>
      )}
    </div>
  );
}
