"use client";

import { useState, useTransition } from "react";
import { MapPin, Search } from "lucide-react";
import { findPlace, type Place } from "@/actions/onboarding";
import { inputClass } from "@/components/modal";

/** Type a town, pick it from the list. Used for the weather. */
export function PlaceFinder({ value, onPick }: { value: Place | null; onPick: (p: Place | null) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // No <form> here: the finder also sits inside the first-run form, and forms can't be nested.
  function search() {
    if (query.trim().length < 2 || pending) return;
    setError(null);
    start(async () => {
      const res = await findPlace(query);
      setResults(res.places);
      if (res.error) setError(res.error);
      else if (res.places.length === 0) setError("No place found with that name.");
    });
  }

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-card-hover px-3 py-2 text-sm">
        <MapPin size={16} className="shrink-0 text-accent" />
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium">{value.name}</span>
          {value.detail && <span className="text-muted">, {value.detail}</span>}
        </span>
        <button type="button" onClick={() => { onPick(null); setResults(null); }} className="min-h-9 rounded-full px-3 text-xs text-muted hover:bg-card hover:text-fg">
          Change
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex gap-2">
        <label htmlFor="place-search" className="sr-only">Your town or city</label>
        <input
          id="place-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          placeholder="Your town or city"
          enterKeyHint="search"
          className={inputClass}
        />
        <button type="button" onClick={search} disabled={pending || query.trim().length < 2} className="bg-brand inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm disabled:opacity-50">
          <Search size={14} /> {pending ? "Looking…" : "Find"}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      {results && results.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-2xl border border-line">
          {results.map((p) => (
            <li key={`${p.lat},${p.lon}`}>
              <button type="button" onClick={() => onPick(p)} className="flex min-h-10 w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-card-hover">
                <MapPin size={14} className="shrink-0 text-muted" />
                <span className="font-medium">{p.name}</span>
                <span className="truncate text-muted">{p.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-xs text-muted">Only the name you type is sent to the free Open-Meteo place search.</p>
    </div>
  );
}
