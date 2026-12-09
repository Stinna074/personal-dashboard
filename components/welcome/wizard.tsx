"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { finishOnboarding, type Place } from "@/actions/onboarding";
import { PlaceFinder } from "@/components/settings/place-finder";
import { inputClass, labelClass } from "@/components/modal";
import { pillPrimary, pillSecondary } from "@/components/ui";
import { DEFAULT_OFF_FOR_NEW_USERS, MODULES } from "@/lib/module-list";

const STEPS = ["You", "Areas", "Start"];

/** First-run setup: name and place, which areas to use, and what to do with the example data. */
export function Wizard({ hasExamples }: { hasExamples: boolean }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [on, setOn] = useState<string[]>(MODULES.map((m) => m.key).filter((k) => !(DEFAULT_OFF_FOR_NEW_USERS as string[]).includes(k)));
  const [examples, setExamples] = useState<"keep" | "remove">("keep");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function next() {
    setError(null);
    if (step === 0 && !name.trim()) return setError("Fill in your name, or a nickname.");
    if (step < STEPS.length - 1) return setStep(step + 1);
    start(async () => {
      const res = await finishOnboarding({ name, place, on, examples: hasExamples ? examples : "keep" });
      if (res.error) return setError(res.error);
      router.replace("/");
      router.refresh();
    });
  }

  return (
    <div className="glass card-shadow rounded-3xl p-6 md:p-8">
      <ol className="mb-6 flex items-center gap-2 text-xs" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2" aria-current={i === step ? "step" : undefined}>
            <span className={`grid size-6 place-items-center rounded-full text-[11px] font-semibold ${i < step ? "bg-accent text-on-ink" : i === step ? "bg-brand" : "bg-card-hover text-muted"}`}>{i < step ? <Check size={12} /> : i + 1}</span>
            <span className={i === step ? "font-medium" : "text-muted"}>{s}</span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-line" aria-hidden />}
          </li>
        ))}
      </ol>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
        className="space-y-5"
      >
        {step === 0 && (
          <>
            <div>
              <h1 className="text-3xl">Welcome to your dashboard</h1>
              <p className="mt-2 text-sm text-muted">One calm place for your day, habits, people, money and goals. Everything stays on this computer. Setting up takes a minute.</p>
            </div>
            <label className="block">
              <span className={labelClass}>What should we call you?</span>
              <input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} autoFocus autoComplete="given-name" className={`${inputClass} mt-1 text-base`} />
            </label>
            <div>
              <span className={labelClass}>Where do you live? (optional, for the weather)</span>
              <div className="mt-1">
                <PlaceFinder value={place} onPick={setPlace} />
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <h1 className="text-3xl">What do you want to use?</h1>
              <p className="mt-2 text-sm text-muted">Today, Week and the weekly review are always there. Turn on what fits your life; you can change this any time in Settings.</p>
            </div>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {MODULES.map((m) => {
                const checked = on.includes(m.key);
                return (
                  <li key={m.key}>
                    <label className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition-colors ${checked ? "border-accent bg-accent-soft" : "border-line hover:bg-card-hover"}`}>
                      <input type="checkbox" checked={checked} onChange={(e) => setOn((s) => (e.target.checked ? [...s, m.key] : s.filter((k) => k !== m.key)))} className="mt-0.5 size-4 accent-[var(--accent)]" />
                      <span>
                        <span className="block font-medium">{m.label}</span>
                        <span className="block text-xs text-muted">{m.text}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h1 className="text-3xl">Ready, {name.trim() || "friend"}</h1>
              <p className="mt-2 text-sm text-muted">A few tips: press Ctrl+K to add anything, Ctrl+/ to search, and ? for all shortcuts. Connect Claude, your calendar and Apple Health later in Settings.</p>
            </div>
            {hasExamples && (
              <fieldset className="space-y-2">
                <legend className={labelClass}>The dashboard came with example data, so you can look around.</legend>
                {(
                  [
                    ["keep", "Keep the examples for now", "Remove them later with one click (a banner on Today shows how)."],
                    ["remove", "Start empty", "Remove the examples now and begin with your own data."],
                  ] as const
                ).map(([v, title, text]) => (
                  <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm ${examples === v ? "border-accent bg-accent-soft" : "border-line hover:bg-card-hover"}`}>
                    <input type="radio" name="examples" checked={examples === v} onChange={() => setExamples(v)} className="mt-0.5 size-4 accent-[var(--accent)]" />
                    <span>
                      <span className="block font-medium">{title}</span>
                      <span className="block text-xs text-muted">{text}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}

        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex items-center gap-2 border-t border-line pt-5">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} className={pillSecondary}>
              <ArrowLeft size={15} /> Back
            </button>
          )}
          <button disabled={pending} className={`${pillPrimary} ml-auto`}>
            {step < STEPS.length - 1 ? (
              <>
                Next <ArrowRight size={15} />
              </>
            ) : pending ? (
              "Setting up…"
            ) : (
              <>
                Open my dashboard <ArrowRight size={15} />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
