"use client";

import { useRef } from "react";
import { CalendarDays } from "lucide-react";

/**
 * Date field that always shows dd-mm-yyyy, whatever language the browser uses.
 * The value stays yyyy-mm-dd, exactly like <input type="date">. Clicking opens the browser's own date picker.
 */
export function DateInput({
  value,
  onChange,
  min,
  max,
  className = "",
  placeholder = "dd-mm-jjjj",
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const shown = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value.slice(8, 10)}-${value.slice(5, 7)}-${value.slice(0, 4)}` : "";

  function openPicker() {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  }

  return (
    <div className={`relative flex cursor-pointer items-center justify-between gap-2 ${className}`} onClick={openPicker}>
      <span className={`min-w-0 truncate whitespace-nowrap tabular-nums ${shown ? "" : "text-muted"}`}>{shown || placeholder}</span>
      <CalendarDays size={15} className="shrink-0 text-muted" />
      <input
        ref={ref}
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel ?? "Date"}
        tabIndex={0}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
}
