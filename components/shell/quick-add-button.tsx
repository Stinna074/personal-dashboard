"use client";

import { Plus } from "lucide-react";

/** Opens the quick add box (same as Ctrl+K). */
export function QuickAddButton({ label = "Add task", className }: { label?: string; className: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("open-quick-add"))} className={className}>
      <Plus size={16} /> {label}
    </button>
  );
}
