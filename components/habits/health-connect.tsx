"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Upload } from "lucide-react";
import { importHealthFile } from "@/actions/health-import";
import Link from "next/link";

/** How to link Apple Health, plus a manual JSON upload. */
export function HealthConnect({ urls, tokenSet, lastDay }: { urls: string[]; tokenSet: boolean; lastDay: string | null }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted">
        Your HLTH tracker writes to Apple Health on your iPhone. The iPhone app <b className="text-fg">Health Auto Export</b> sends that data to this dashboard
        automatically (Premium, for the REST API automation).
        {lastDay ? ` Last data received for ${lastDay.split("-").reverse().join("-")}.` : ""}
      </p>
      <ol className="list-decimal space-y-1.5 pl-5 text-muted">
        <li>
          {tokenSet ? (
            <span className="text-good">Your health token is set.</span>
          ) : (
            <>
              Make a health token on the <Link href="/settings#connections" className="underline underline-offset-2 hover:text-accent">Settings page</Link> (Connections, Apple Health).
            </>
          )}
        </li>
        <li>In Health Auto Export: Automations → new → REST API, format JSON, period Since last sync, every hour.</li>
        <li>
          URL (iPhone and PC on the same Wi-Fi):
          <div className="mt-1 space-y-1">
            {urls.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(u);
                  setCopied(u);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl bg-card-hover px-3 py-1.5 text-left font-mono text-xs text-fg"
              >
                <span className="truncate">{u}</span>
                {copied === u ? <Check size={13} /> : <Copy size={13} />}
              </button>
            ))}
          </div>
        </li>
        <li>
          Header: <code className="rounded bg-card-hover px-1">Authorization</code> = <code className="rounded bg-card-hover px-1">Bearer</code> + your HEALTH_TOKEN.
        </li>
        <li>Pick steps, sleep analysis, resting heart rate, heart rate variability, active energy, weight, VO2 max and blood oxygen.</li>
      </ol>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          start(async () => {
            const r = await importHealthFile(fd);
            setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: r.message ?? "Saved." });
            if (!r.error) {
              if (fileRef.current) fileRef.current.value = "";
              router.refresh();
            }
          });
        }}
        className="space-y-2 border-t border-line pt-4"
      >
        <div className="text-xs font-medium text-muted">Or upload an export file by hand (JSON from Health Auto Export)</div>
        <div className="flex gap-2">
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-full border border-dashed border-line px-3 py-2 text-muted hover:bg-card-hover">
            <Upload size={14} />
            <input ref={fileRef} name="file" type="file" accept=".json,application/json" className="w-full min-w-0 text-xs file:hidden" />
          </label>
          <button disabled={pending} className="bg-brand shrink-0 rounded-full px-4 text-sm font-medium disabled:opacity-60">
            {pending ? "…" : "Upload"}
          </button>
        </div>
        {msg && <p className={msg.ok ? "text-good" : "text-danger"}>{msg.text}</p>}
      </form>
    </div>
  );
}
