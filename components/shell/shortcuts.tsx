"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/modal";

const SHORTCUTS: [string, string][] = [
  ["Ctrl K", "Quick add: task, note, idea or trade"],
  ["Alt 1 to 4", "Switch type inside quick add"],
  ["Ctrl /", "Search everything"],
  ["Ctrl J", "Ask Claude"],
  ["?", "This list"],
  ["Esc", "Close a window"],
];

function typing(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

/** Press ? anywhere (outside a text field) to see all keyboard shortcuts. */
export function Shortcuts() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !typing(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-shortcuts", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-shortcuts", onOpen);
    };
  }, []);

  if (!open) return null;
  return (
    <Modal title="Keyboard shortcuts" onClose={() => setOpen(false)}>
      <dl className="divide-y divide-line text-sm">
        {SHORTCUTS.map(([keys, what]) => (
          <div key={keys} className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-muted">{what}</dt>
            <dd>
              <kbd className="rounded-md border border-line bg-card px-2 py-0.5 text-xs font-medium">{keys}</kbd>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-muted">On a Mac, use Cmd instead of Ctrl.</p>
    </Modal>
  );
}
