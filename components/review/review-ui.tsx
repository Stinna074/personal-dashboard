"use client";

import { useState, useTransition } from "react";
import { Check, RefreshCw, Sparkles } from "lucide-react";
import { generateReviewAction, saveReviewAnswers } from "@/actions/review";
import type { ReviewAnswer } from "@/lib/review-types";

export function GenerateReviewButton({ week, label, primary }: { week: string; label: string; primary?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        onClick={() =>
          start(async () => {
            const r = await generateReviewAction(week);
            setError(r.error ?? null);
          })
        }
        disabled={pending}
        className={
          primary
            ? "bg-brand flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-60"
            : "flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-muted hover:bg-card-hover hover:text-fg disabled:opacity-60"
        }
      >
        {primary ? <Sparkles size={16} /> : <RefreshCw size={12} className={pending ? "motion-safe:animate-spin" : ""} />}
        {pending ? "Working… (can take a minute)" : label}
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function ReflectionForm({ week, initial }: { week: string; initial: ReviewAnswer[] }) {
  const [answers, setAnswers] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          await saveReviewAnswers(week, answers);
          setSaved(true);
        });
      }}
      className="space-y-4"
    >
      {answers.map((a, i) => (
        <label key={i} className="block">
          <span className="mb-1.5 block text-sm font-medium">
            {i + 1}. {a.question}
          </span>
          <textarea
            value={a.answer}
            onChange={(e) => {
              setSaved(false);
              setAnswers((list) => list.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)));
            }}
            rows={3}
            placeholder="Write a few honest lines…"
            className="w-full resize-y rounded-xl border border-line bg-bg/40 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus:border-accent"
          />
        </label>
      ))}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="bg-brand rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-60">
          {pending ? "Saving…" : "Save answers"}
        </button>
        {saved && (
          <span className="flex items-center gap-1 text-sm text-good">
            <Check size={16} /> Saved
          </span>
        )}
      </div>
    </form>
  );
}
