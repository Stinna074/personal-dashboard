"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { deleteHolding, saveHolding } from "@/actions/portfolio";
import { Modal, inputClass, labelClass } from "@/components/modal";

export type HoldingInput = { id: string; symbol: string; name: string; quantity: number; avgPrice: number; currency: string };

const toInput = (v: number) => String(v).replace(".", ",");

export function AddHoldingButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="bg-brand inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium">
        <Plus size={16} /> Add stock
      </button>
      {open && <HoldingModal onClose={() => setOpen(false)} />}
    </>
  );
}

export function EditHoldingButton({ holding }: { holding: HoldingInput }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={`Edit ${holding.symbol}`} className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
        <Pencil size={14} />
      </button>
      {open && <HoldingModal holding={holding} onClose={() => setOpen(false)} />}
    </>
  );
}

function HoldingModal({ holding, onClose }: { holding?: HoldingInput; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({
    symbol: holding?.symbol ?? "",
    quantity: holding ? toInput(holding.quantity) : "",
    avgPrice: holding ? toInput(holding.avgPrice) : "",
    currency: holding?.currency ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <Modal title={holding ? `Edit ${holding.symbol}` : "Add a stock or ETF"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await saveHolding({ id: holding?.id, ...f });
            if (r.error) setError(r.error);
            else {
              router.refresh();
              onClose();
            }
          });
        }}
        className="grid grid-cols-2 gap-3"
      >
        <label className={`${labelClass} col-span-2`}>
          Ticker (as on Yahoo Finance)
          <input
            autoFocus
            value={f.symbol}
            onChange={(e) => setF({ ...f, symbol: e.target.value })}
            placeholder="AAPL, ASML.AS, VWRL.AS"
            className={`${inputClass} mt-1 uppercase`}
          />
        </label>
        <label className={labelClass}>
          Number of shares
          <input inputMode="decimal" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Average buy price
          <input inputMode="decimal" value={f.avgPrice} onChange={(e) => setF({ ...f, avgPrice: e.target.value })} className={`${inputClass} mt-1`} />
        </label>
        <label className={`${labelClass} col-span-2`}>
          Currency of the buy price
          <input
            value={f.currency}
            onChange={(e) => setF({ ...f, currency: e.target.value })}
            placeholder="Leave empty to use the stock's own currency"
            className={`${inputClass} mt-1 uppercase`}
          />
        </label>
        {error && <p className="col-span-2 text-sm text-danger">{error}</p>}
        <div className="col-span-2 mt-2 flex justify-between gap-2">
          {holding ? (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await deleteHolding(holding.id);
                  router.refresh();
                  onClose();
                })
              }
              className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-danger hover:bg-danger/10"
            >
              <Trash2 size={14} /> Remove
            </button>
          ) : (
            <span />
          )}
          <button disabled={pending} className="bg-brand rounded-full px-5 py-2 text-sm font-medium disabled:opacity-60">
            {pending ? "Checking ticker…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
