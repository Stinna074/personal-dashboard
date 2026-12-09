"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Bell, X } from "lucide-react";
import { dismiss } from "@/actions/reminders";
import type { ActiveReminder } from "@/lib/reminder-types";

export function ReminderStrip({ reminders }: { reminders: ActiveReminder[] }) {
  const [pending, start] = useTransition();
  if (!reminders.length) return null;
  return (
    <div className="glass card-shadow flex flex-col divide-y divide-line rounded-2xl px-5 py-1 text-sm">
      {reminders.map((r) => (
        <div key={r.id} className="flex items-center gap-3 py-2">
          <Bell size={16} className="shrink-0 text-accent" />
          <Link href={r.href} className="min-w-0 flex-1 hover:text-accent">
            <span className="font-semibold">{r.title}</span>
            <span className="text-muted">. {r.text}</span>
          </Link>
          <button
            disabled={pending}
            onClick={() => start(() => dismiss(r.id))}
            aria-label={`Dismiss ${r.title} for today`}
            title="Dismiss for today"
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
