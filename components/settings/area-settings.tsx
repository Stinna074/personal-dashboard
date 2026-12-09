"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveModules, saveSources } from "@/actions/preferences";
import { savePlace, type Place } from "@/actions/onboarding";
import { PlaceFinder } from "@/components/settings/place-finder";
import { MODULES } from "@/lib/module-list";

/** Switch areas of the dashboard on or off. Turning one off hides it; nothing is deleted. */
export function ModulesSettings({ off }: { off: string[] }) {
  const [on, setOn] = useState(() => MODULES.map((m) => m.key).filter((k) => !off.includes(k)) as string[]);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  function toggle(key: string, value: boolean) {
    const next = value ? [...on, key] : on.filter((k) => k !== key);
    setOn(next);
    setSaved(false);
    start(async () => {
      await saveModules(next);
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 uw:grid-cols-3">
        {MODULES.map((m) => (
          <li key={m.key}>
            <Switch checked={on.includes(m.key)} onChange={(v) => toggle(m.key, v)} label={m.label} text={m.text} disabled={pending} />
          </li>
        ))}
      </ul>
      <p className="mt-3 min-h-4 text-xs text-muted" role="status">
        {pending ? "Saving…" : saved ? "Saved. The menu and Today are updated." : "Turning an area off hides it from the menu, Today, search and reminders. Its data stays."}
      </p>
    </div>
  );
}

const SOURCES = [
  {
    key: "yahoo",
    label: "Prices from Yahoo Finance",
    text: "Stock, ETF and futures prices for Portfolio and Trading. Unofficial and free, meant for personal use.",
  },
  {
    key: "forexfactory",
    label: "Economic calendar from Forex Factory",
    text: "This week's high-impact news on Trading. Free weekly feed, meant for personal use.",
  },
];

export function SourcesSettings({ off }: { off: string[] }) {
  const [list, setList] = useState(off);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <ul className="space-y-2">
      {SOURCES.map((s) => (
        <li key={s.key}>
          <Switch
            checked={!list.includes(s.key)}
            label={s.label}
            text={s.text}
            disabled={pending}
            onChange={(v) => {
              const next = v ? list.filter((k) => k !== s.key) : [...list, s.key];
              setList(next);
              start(async () => {
                await saveSources(next);
                router.refresh();
              });
            }}
          />
        </li>
      ))}
    </ul>
  );
}

export function PlaceSettings({ initial }: { initial: Place | null }) {
  const [place, setPlace] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  return (
    <div>
      <PlaceFinder
        value={place}
        onPick={(p) => {
          setPlace(p);
          if (p) start(async () => { await savePlace(p); setMsg(`Saved: the weather is now for ${p.name}.`); router.refresh(); });
          else setMsg(null);
        }}
      />
      {msg && <p className="mt-1 text-xs text-good">{msg}</p>}
    </div>
  );
}

function Switch({ checked, onChange, label, text, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; text: string; disabled?: boolean }) {
  return (
    <label className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition-colors ${checked ? "border-accent/50 bg-accent-soft" : "border-line hover:bg-card-hover"}`}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 ${checked ? "bg-accent" : "bg-line"}`}>
        <span className={`size-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : ""}`} />
      </span>
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        <span className="block text-xs text-muted">{text}</span>
      </span>
    </label>
  );
}
