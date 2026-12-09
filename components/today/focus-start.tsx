"use client";

import { Timer } from "lucide-react";

/** Starts a focus block on today's one thing. */
export function FocusStart({ title }: { title: string }) {
  return (
    <button
      onClick={() => window.dispatchEvent(new CustomEvent("start-focus", { detail: { title } }))}
      className="inline-flex items-center gap-1.5 rounded-full border border-on-ink/25 px-4 py-2 text-sm font-medium transition-colors hover:bg-on-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-ink"
    >
      <Timer size={15} /> Focus block
    </button>
  );
}
