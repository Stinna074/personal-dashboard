import Link from "next/link";
import { NotebookPen, Search } from "lucide-react";
import { formatDayLong } from "@/lib/dates";
import { inputClass } from "@/components/modal";

type Entry = { day: string; journal: string };

/** Earlier journal entries, newest first, with a search box (works without JavaScript). */
export function JournalHistory({ entries, query, total, keep, editHref }: { entries: Entry[]; query: string; total: number; keep: Record<string, string>; editHref: (day: string) => string }) {
  return (
    <div className="space-y-4">
      <form action="/habits" className="flex gap-2" role="search">
        {Object.entries(keep).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input name="jq" defaultValue={query} placeholder="Search your journal…" aria-label="Search your journal" className={`${inputClass} pl-9`} />
        </div>
        {query && (
          <Link href={editHref("")} className="self-center text-xs text-muted hover:text-fg">
            Clear
          </Link>
        )}
      </form>

      {entries.length === 0 ? (
        <p className="text-sm text-muted">{query ? `Nothing found for "${query}".` : "Your journal entries appear here once you write one in the health log."}</p>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {entries.map((e) => (
              <li key={e.day} className="py-3">
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-baseline gap-3">
                    <span className="w-48 shrink-0 text-sm font-medium tabular-nums">{formatDayLong(e.day)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-muted group-open:hidden">{e.journal.replace(/\s+/g, " ")}</span>
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{highlight(e.journal, query)}</p>
                  <Link href={editHref(e.day)} className="mt-2 inline-flex items-center gap-1 text-xs text-muted hover:text-accent">
                    <NotebookPen size={12} /> Edit this day
                  </Link>
                </details>
              </li>
            ))}
          </ul>
          {total > entries.length && <p className="text-xs text-muted">Showing the newest {entries.length} of {total}. Search to find older ones.</p>}
        </>
      )}
    </div>
  );
}

function highlight(text: string, q: string): React.ReactNode {
  if (!q) return text;
  const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"));
  return parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-accent-soft px-0.5 text-fg">{p}</mark> : p));
}
