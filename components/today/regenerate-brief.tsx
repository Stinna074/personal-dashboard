"use client";

import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { regenerateBrief } from "@/actions/ai";

export function RegenerateBrief({ label }: { label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      onClick={() => start(async () => void (await regenerateBrief()))}
      disabled={pending}
      className="flex min-h-8 items-center gap-1.5 text-xs text-muted hover:text-fg disabled:opacity-60"
    >
      <RefreshCw size={12} className={pending ? "motion-safe:animate-spin" : ""} />
      {pending ? "Writing…" : label}
    </button>
  );
}
