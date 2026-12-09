"use client";

import { useState, useTransition } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import { newHealthToken, revealHealthToken, saveSetting, testConnection, type TestResult } from "@/actions/settings";
import type { ConfigKey } from "@/lib/config";
import { inputClass, labelClass } from "@/components/modal";
import { pillSecondary } from "@/components/ui";

export type FieldView = { key: ConfigKey; label: string; help?: string; secret: boolean; value: string; source: "app" | "env" | null; placeholder?: string; multiline?: boolean };
export type GroupView = { id: string; title: string; text: string; test?: "claude" | "calendar" | "finnhub" | "health"; fields: FieldView[] };

export function Connections({ groups }: { groups: GroupView[] }) {
  return (
    <div className="divide-y divide-line">
      {groups.map((g) => (
        <Group key={g.id} group={g} />
      ))}
    </div>
  );
}

function Group({ group }: { group: GroupView }) {
  const [result, setResult] = useState<TestResult | null>(null);
  const [testing, start] = useTransition();
  const test = () => group.test && start(async () => setResult(await testConnection(group.test!)));

  return (
    <section className="py-5 first:pt-0 last:pb-0" aria-labelledby={`g-${group.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`g-${group.id}`} className="text-sm font-semibold">
            {group.title}
          </h3>
          <p className="mt-0.5 text-xs text-muted">{group.text}</p>
        </div>
        {group.test && (
          <div className="flex items-center gap-2">
            {result && <span className={`text-xs ${result.ok ? "text-good" : "text-danger"}`}>{result.text}</span>}
            <button type="button" onClick={test} disabled={testing} className={`${pillSecondary} px-3 py-1 text-xs`}>
              <RefreshCw size={12} className={testing ? "animate-spin motion-reduce:animate-none" : ""} /> Test
            </button>
          </div>
        )}
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {group.fields.map((f) => (
          <Field key={f.key} field={f} onSaved={() => group.test && setResult(null)} />
        ))}
      </div>
      {group.id === "health" && <HealthTokenTools />}
    </section>
  );
}

function Field({ field, onSaved }: { field: FieldView; onSaved: () => void }) {
  const [value, setValue] = useState(field.secret ? "" : field.value);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = field.secret ? value.trim() !== "" : value.trim() !== field.value;

  function save(next: string) {
    setMsg(null);
    start(async () => {
      const res = await saveSetting(field.key, next);
      if (res.error) setMsg({ ok: false, text: res.error });
      else {
        setMsg({ ok: true, text: next ? "Saved" : "Removed" });
        if (field.secret) setValue("");
        onSaved();
      }
    });
  }

  return (
    <form
      className={field.multiline ? "md:col-span-2" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty) save(value);
      }}
    >
      <label className="block">
        <span className={labelClass}>
          {field.label}
          {field.source === "env" && <span className="ml-1 font-normal">(from .env.local)</span>}
        </span>
        <div className={`mt-1 flex gap-2 ${field.multiline ? "items-end" : ""}`}>
          {field.multiline ? (
            <textarea
              rows={3}
              maxLength={1000}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={field.placeholder}
              className={`${inputClass} resize-y`}
            />
          ) : (
            <input
              type={field.secret ? "password" : "text"}
              autoComplete="off"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={field.secret ? field.value || field.placeholder || "Not set" : field.placeholder}
              className={inputClass}
            />
          )}
          {dirty && (
            <button disabled={pending} className="bg-brand min-h-9 shrink-0 rounded-lg px-3 text-sm disabled:opacity-50">
              Save
            </button>
          )}
        </div>
      </label>
      <div className="mt-1 flex min-h-4 items-center gap-3 text-xs">
        {field.help && <span className="text-muted">{field.help}</span>}
        {msg && <span className={msg.ok ? "text-good" : "text-danger"}>{msg.text}</span>}
        {field.source === "app" && !dirty && (
          <button type="button" onClick={() => save("")} disabled={pending} className="ml-auto min-h-6 px-1 text-muted underline-offset-2 hover:text-fg hover:underline">
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

function HealthTokenTools() {
  const [shown, setShown] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  async function copy(token: string) {
    setShown(token);
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (plain http on another device): the token is shown so you can copy it by hand.
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (shown !== null || confirm("Make a new token? The iPhone app then needs the new one too.")) start(async () => copy(await newHealthToken()));
          }}
          className={`${pillSecondary} px-3 py-1 text-xs`}
        >
          Make a new token
        </button>
        <button type="button" disabled={pending} onClick={() => start(async () => copy(await revealHealthToken()))} className={`${pillSecondary} px-3 py-1 text-xs`}>
          {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copied" : "Copy token"}
        </button>
      </div>
      {shown && (
        <p className="break-all rounded-lg bg-card-hover px-3 py-2 font-mono text-xs">
          Bearer {shown}
          <span className="mt-1 block font-sans text-muted">Paste this as the Authorization header in Health Auto Export.</span>
        </p>
      )}
    </div>
  );
}
