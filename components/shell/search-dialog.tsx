"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { search, type SearchHit } from "@/actions/search";

// Search everything, opened with Ctrl+/ (Cmd+/ on a Mac) or the Search button in the sidebar.
export function SearchDialog() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const [searched, setSearched] = useState("");
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    }
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-search", onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.select(), 0);
  }, [open]);

  // Search a moment after typing stops.
  useEffect(() => {
    const term = q.trim();
    const id = setTimeout(() => {
      if (term.length < 2) {
        setHits([]);
        setSearched("");
        return;
      }
      start(async () => {
        const res = await search(term);
        setHits(res);
        setActive(0);
        setSearched(term);
      });
    }, 200);
    return () => clearTimeout(id);
  }, [q]);

  if (!open) return null;

  function go(hit: SearchHit | undefined) {
    if (!hit) return;
    setOpen(false);
    router.push(hit.href);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-scrim p-4 pt-[10vh]" onMouseDown={() => setOpen(false)}>
      <div role="dialog" aria-label="Search" onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-2xl overflow-hidden rounded-3xl border border-line bg-bg card-shadow">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, hits.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(hits[active]);
              }
            }}
            placeholder="Search tasks, ideas, trades, journal, videos, projects…"
            aria-label="Search"
            className="min-w-0 flex-1 bg-transparent text-base outline-none focus-visible:ring-2 focus-visible:ring-accent/40 placeholder:text-muted"
          />
          <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-1 text-muted hover:bg-card-hover hover:text-fg">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {q.trim().length < 2 ? (
            <p className="px-3 py-6 text-center text-sm text-muted">Type at least 2 letters.</p>
          ) : hits.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted">{pending || searched !== q.trim() ? "Searching…" : `Nothing found for "${q.trim()}".`}</p>
          ) : (
            <ul role="listbox">
              {hits.map((h, i) => (
                <li key={h.id} role="option" aria-selected={i === active}>
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(h)}
                    className={`flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left ${i === active ? "bg-card-hover" : ""}`}
                  >
                    <span className="mt-0.5 w-16 shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-center text-[11px] font-medium text-accent">{h.kind}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{h.title}</span>
                      {h.snippet && <span className="block truncate text-xs text-muted">{h.snippet}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">{h.meta}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex gap-4 border-t border-line px-5 py-2 text-[11px] text-muted">
          <span>↑ ↓ to move</span>
          <span>Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
