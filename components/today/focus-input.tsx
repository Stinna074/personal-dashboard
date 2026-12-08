"use client";

import { useState, useTransition } from "react";
import { saveFocus } from "@/actions/daily";

export function FocusInput({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();

  function save() {
    if (value === saved) return;
    start(async () => {
      await saveFocus(value);
      setSaved(value);
    });
  }

  return (
    <div className="flex items-center gap-3">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        placeholder="Type one thing to finish today"
        maxLength={200}
        className="w-full bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-current placeholder:opacity-50 md:text-3xl uw:text-4xl"
      />
      <span className="shrink-0 text-xs opacity-60">{pending ? "Saving…" : value !== saved ? "Enter to save" : ""}</span>
    </div>
  );
}
