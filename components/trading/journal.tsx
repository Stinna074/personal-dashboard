"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteTrade } from "@/actions/trading";
import { TradeForm, type Option, type TradeRow } from "./trade-form";

const usd = (v: number) => new Intl.NumberFormat("nl-NL", { style: "currency", currencyDisplay: "narrowSymbol", currency: "USD", maximumFractionDigits: 2 }).format(v);
const dmy = (d: string) => d.split("-").reverse().join("-");

type Props = { trades: TradeRow[]; accounts: Option[]; setups: Option[]; mistakes: Option[]; today: string };

/** "New trade" button that opens the trade form. */
export function AddTradeButton(props: Omit<Props, "trades">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={props.accounts.length === 0}
        title={props.accounts.length === 0 ? "Add an account first" : undefined}
        className="bg-brand flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium shadow-lg shadow-indigo-500/30 disabled:opacity-50"
      >
        <Plus size={16} /> New trade
      </button>
      {open && <TradeForm {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

export function TradeJournal({ trades, accounts, setups, mistakes, today }: Props) {
  const [editing, setEditing] = useState<TradeRow | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  const name = (list: Option[], id: string | null) => list.find((x) => x.id === id)?.name ?? "–";

  if (trades.length === 0) return <p className="py-6 text-center text-sm text-muted">No trades in this period yet.</p>;

  return (
    <>
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="px-5 py-2 font-medium">Date</th>
              <th className="py-2 font-medium">Account</th>
              <th className="py-2 font-medium">Trade</th>
              <th className="py-2 font-medium">Setup</th>
              <th className="py-2 text-right font-medium">Entry → Exit</th>
              <th className="py-2 text-right font-medium">P&L</th>
              <th className="py-2 text-right font-medium">R</th>
              <th className="py-2 pl-4 font-medium">Mistakes / emotions</th>
              <th className="px-5 py-2" />
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <tr key={t.id} className="group border-b border-line/60 last:border-0 hover:bg-card-hover/50">
                <td className="whitespace-nowrap px-5 py-2.5">
                  {dmy(t.day)}
                  <span className="ml-1.5 text-muted">{t.time}</span>
                </td>
                <td className="py-2.5">{name(accounts, t.accountId)}</td>
                <td className="whitespace-nowrap py-2.5">
                  <span className={`mr-1.5 rounded px-1.5 py-0.5 text-xs font-semibold ${t.direction === "long" ? "bg-emerald-500/15 text-emerald-500" : "bg-rose-500/15 text-rose-400"}`}>
                    {t.direction === "long" ? "LONG" : "SHORT"}
                  </span>
                  {t.contracts}× {t.instrument}
                </td>
                <td className="py-2.5">{name(setups, t.setupId)}</td>
                <td className="whitespace-nowrap py-2.5 text-right tabular-nums text-muted">
                  {t.entry !== null && t.exit !== null ? `${t.entry.toLocaleString("nl-NL")} → ${t.exit.toLocaleString("nl-NL")}` : "–"}
                </td>
                <td className={`py-2.5 text-right font-semibold tabular-nums ${t.pnl >= 0 ? "text-emerald-500" : "text-rose-400"}`}>{usd(t.pnl)}</td>
                <td className="py-2.5 text-right tabular-nums">{t.rMultiple !== null ? `${t.rMultiple.toLocaleString("nl-NL")}R` : "–"}</td>
                <td className="max-w-64 py-2.5 pl-4">
                  <div className="flex flex-wrap gap-1">
                    {t.ruleBroken && <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-xs text-rose-400">Rule broken</span>}
                    {t.mistakeIds.map((id) => (
                      <span key={id} className="rounded bg-orange-500/15 px-1.5 py-0.5 text-xs text-orange-400">
                        {name(mistakes, id)}
                      </span>
                    ))}
                    {t.emotions && <span className="text-xs text-muted">{t.emotions}</span>}
                  </div>
                </td>
                <td className="whitespace-nowrap px-5 py-2.5 text-right">
                  {confirm === t.id ? (
                    <span className="text-xs">
                      Delete?{" "}
                      <button
                        className="font-medium text-danger"
                        onClick={() =>
                          start(async () => {
                            await deleteTrade(t.id);
                            setConfirm(null);
                            router.refresh();
                          })
                        }
                      >
                        Yes
                      </button>{" "}
                      <button className="text-muted" onClick={() => setConfirm(null)}>
                        No
                      </button>
                    </span>
                  ) : (
                    <span className="flex justify-end gap-1 text-muted">
                      {t.screenshot && (
                        <button aria-label="View screenshot" onClick={() => setViewing(t.screenshot)} className="rounded p-1.5 hover:bg-card-hover hover:text-fg">
                          <Camera size={15} />
                        </button>
                      )}
                      <button aria-label="Edit trade" onClick={() => setEditing(t)} className="rounded p-1.5 hover:bg-card-hover hover:text-fg">
                        <Pencil size={15} />
                      </button>
                      <button aria-label="Delete trade" onClick={() => setConfirm(t.id)} className="rounded p-1.5 hover:bg-card-hover hover:text-danger">
                        <Trash2 size={15} />
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <TradeForm trade={editing} accounts={accounts} setups={setups} mistakes={mistakes} today={today} onClose={() => setEditing(null)} />
      )}
      {viewing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6" onClick={() => setViewing(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/uploads/${viewing}`} alt="Trade screenshot" className="max-h-full max-w-full rounded-xl" />
        </div>
      )}
    </>
  );
}
