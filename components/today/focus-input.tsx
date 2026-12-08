"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { saveFocus } from "@/actions/daily";

export function FocusInput({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLTextAreaElement>(null);

  // Grow with the text so a long focus wraps onto a second line instead of being cut off.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  function save() {
    if (value === saved) return;
    start(async () => {
      await saveFocus(value);
      setSaved(value);
    });
  }

  return (
    <div className="flex items-end gap-3">
      <textarea
        ref={ref}
        rows={1}
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\n/g, " "))}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        placeholder="Type one thing to finish today"
        maxLength={200}
        aria-label="Today's one thing"
        className="display block w-full resize-none overflow-hidden rounded-md bg-transparent text-3xl leading-[1.1] outline-none placeholder:text-current placeholder:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-on-ink/60 md:text-4xl uw:text-5xl"
      />
      <span className="shrink-0 pb-1 text-xs opacity-60">{pending ? "Saving…" : value !== saved ? "Enter to save" : ""}</span>
    </div>
  );
}
