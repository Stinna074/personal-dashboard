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
        className="w-full bg-transparent font-serif text-2xl italic outline-none placeholder:text-muted/60 uw:text-3xl"
      />
      <span className="shrink-0 text-xs text-muted">{pending ? "Saving…" : value !== saved ? "Enter to save" : ""}</span>
    </div>
  );
}
