"use client";

import { useState, useTransition } from "react";
import { newTopic, sendTestPush, updateReminderSettings } from "@/actions/reminders";
import { REMINDER_LABELS, type ReminderId, type ReminderSettings } from "@/lib/reminder-types";
import { inputClass, labelClass } from "@/components/modal";
import { pillPrimary, pillSecondary } from "@/components/ui";

const IDS: ReminderId[] = ["dates", "habits", "trading", "review", "shutdown"];

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-accent" : "bg-line"}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-on-ink shadow transition-transform left-0.5 ${on ? "translate-x-5" : "translate-x-0"}`} />
    </button>
  );
}

export function ReminderSettingsForm({ initial }: { initial: ReminderSettings }) {
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function save(next = s, after?: () => Promise<void>) {
    setMsg(null);
    start(async () => {
      const res = await updateReminderSettings(next);
      if (res.error) return setMsg({ ok: false, text: res.error });
      if (after) await after();
      else setMsg({ ok: true, text: "Saved." });
    });
  }

  return (
    <div className="space-y-6">
      <ul className="divide-y divide-line">
        {IDS.map((id) => (
          <li key={id} className="flex flex-wrap items-center gap-4 py-3">
            <Toggle on={s[id].on} label={REMINDER_LABELS[id].title} onChange={(on) => setS((s) => ({ ...s, [id]: { ...s[id], on } }))} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{REMINDER_LABELS[id].title}</div>
              <div className="text-xs text-muted">{REMINDER_LABELS[id].when}</div>
            </div>
            <label className="flex items-center gap-2 text-xs text-muted">
              from
              <input
                type="time"
                value={s[id].time}
                onChange={(e) => setS((s) => ({ ...s, [id]: { ...s[id], time: e.target.value } }))}
                className={`${inputClass} w-28`}
                aria-label={`${REMINDER_LABELS[id].title} time`}
              />
            </label>
          </li>
        ))}
      </ul>

      <div className="space-y-4 border-l-2 border-line py-1 pl-4">
        <div className="flex items-center gap-4">
          <Toggle on={s.push} label="Phone notifications" onChange={(push) => setS((s) => ({ ...s, push }))} />
          <div>
            <div className="text-sm font-medium">Phone notifications (ntfy)</div>
            <div className="text-xs text-muted">Only the short line you see on Today is sent, nothing else from your dashboard.</div>
          </div>
        </div>

        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Install the free <span className="font-medium text-fg">ntfy</span> app on your iPhone (App Store).</li>
          <li>Press <span className="font-medium text-fg">Make a topic</span> below, then Save.</li>
          <li>In the app, tap <span className="font-medium text-fg">+</span>, paste the topic name and subscribe.</li>
          <li>Press <span className="font-medium text-fg">Send test</span>. Your phone should buzz within a few seconds.</li>
        </ol>

        <div>
          <span className={labelClass}>Topic (keep it secret, anyone with the name can read it)</span>
          <div className="mt-1 flex gap-2">
            <input aria-label="Topic" value={s.ntfyTopic} onChange={(e) => setS((s) => ({ ...s, ntfyTopic: e.target.value }))} className={`${inputClass} font-mono`} placeholder="dashboard-…" />
            <button
              type="button"
              className={`${pillSecondary} shrink-0`}
              onClick={() => start(async () => {
                const topic = await newTopic();
                setS((s) => ({ ...s, ntfyTopic: topic }));
              })}
            >
              Make a topic
            </button>
          </div>
        </div>

        <details className="text-sm">
          <summary className="cursor-pointer text-xs text-muted">More options</summary>
          <div className="mt-3 space-y-3">
            <label className="block">
              <span className={labelClass}>ntfy server</span>
              <input aria-label="ntfy server" value={s.ntfyServer} onChange={(e) => setS((s) => ({ ...s, ntfyServer: e.target.value }))} className={`${inputClass} mt-1`} />
            </label>
            <label className="block">
              <span className={labelClass}>Link to open when you tap a notification (optional, e.g. your Tailscale address)</span>
              <input aria-label="Link to open" value={s.openUrl} onChange={(e) => setS((s) => ({ ...s, openUrl: e.target.value }))} className={`${inputClass} mt-1`} />
            </label>
          </div>
        </details>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button disabled={pending} onClick={() => save()} className={pillPrimary}>
          Save
        </button>
        <button
          disabled={pending || !s.ntfyTopic}
          onClick={() =>
            save(s, async () => {
              const res = await sendTestPush();
              setMsg(res.ok ? { ok: true, text: "Saved and test sent. Check your phone." } : { ok: false, text: `Test failed: ${res.error}` });
            })
          }
          className={pillSecondary}
        >
          Send test
        </button>
        {msg && <span className={`text-sm ${msg.ok ? "text-muted" : "text-red-600 dark:text-red-400"}`}>{msg.text}</span>}
      </div>
    </div>
  );
}
