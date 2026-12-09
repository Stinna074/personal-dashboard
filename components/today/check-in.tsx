"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveCheckIn } from "@/actions/daily";

const MOOD = ["Awful", "Low", "Okay", "Good", "Great"];
const ENERGY = ["Empty", "Low", "Okay", "Good", "Full"];

/** Two taps a day: how you feel and how much energy you have. Feeds the insights on Habits & health. */
export function CheckIn({ mood: initialMood, energy: initialEnergy }: { mood: number | null; energy: number | null }) {
  const [mood, setMood] = useState(initialMood);
  const [energy, setEnergy] = useState(initialEnergy);
  const [, start] = useTransition();
  const router = useRouter();

  function pick(kind: "mood" | "energy", value: number) {
    const current = kind === "mood" ? mood : energy;
    const next = current === value ? null : value;
    if (kind === "mood") setMood(next);
    else setEnergy(next);
    start(async () => {
      await saveCheckIn({ [kind]: next });
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <Scale label="Mood" labels={MOOD} value={mood} onPick={(v) => pick("mood", v)} />
      <Scale label="Energy" labels={ENERGY} value={energy} onPick={(v) => pick("energy", v)} />
      <p className="text-xs text-muted">{mood && energy ? "Saved for today. Tap again to change it." : "Two taps. After a few weeks, Habits & health shows what lifts you up."}</p>
    </div>
  );
}

function Scale({ label, labels, value, onPick }: { label: string; labels: string[]; value: number | null; onPick: (v: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-5 gap-1 rounded-2xl bg-card-hover p-1">
        {labels.map((l, i) => {
          const v = i + 1;
          const on = value === v;
          return (
            <button
              key={l}
              type="button"
              onClick={() => onPick(v)}
              aria-pressed={on}
              className={`min-h-10 rounded-xl px-1 text-xs transition-colors ${on ? "bg-brand font-semibold card-shadow" : "text-muted hover:bg-card hover:text-fg"}`}
            >
              {l}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
