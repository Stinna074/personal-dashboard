import "server-only";
import { cfg } from "@/lib/config";
import { sourceOn } from "@/lib/sources";
import { TIME_ZONE } from "@/lib/dates";

// Market data from free sources. Each part fails quietly: the page then shows a short note instead.
// - NQ price: Yahoo Finance (unofficial, about 10-15 min delayed, no key)
// - Economic calendar: Forex Factory weekly feed (unofficial, no key)
// - Headlines: Finnhub (free key in FINNHUB_API_KEY)

const UA = { "User-Agent": "Mozilla/5.0 (personal dashboard)" };

export type Quote = { price: number; change: number; changePct: number; time: string; points: { label: string; value: number }[] };

export async function getNqQuote(): Promise<Quote | null> {
  if (!(await sourceOn("yahoo"))) return null;
  try {
    const res = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/NQ=F?interval=15m&range=1d", {
      headers: UA,
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const r = json.chart?.result?.[0];
    if (!r?.meta?.regularMarketPrice) return null;
    const price: number = r.meta.regularMarketPrice;
    const prev: number = r.meta.chartPreviousClose ?? r.meta.previousClose ?? price;
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false });
    const closes: (number | null)[] = r.indicators?.quote?.[0]?.close ?? [];
    const stamps: number[] = r.timestamp ?? [];
    const points = stamps
      .map((t, i) => ({ label: fmt.format(new Date(t * 1000)), value: closes[i] }))
      .filter((p): p is { label: string; value: number } => typeof p.value === "number")
      .map((p) => ({ label: p.label, value: Math.round(p.value * 4) / 4 }));
    return {
      price,
      change: price - prev,
      changePct: prev ? ((price - prev) / prev) * 100 : 0,
      time: fmt.format(new Date((r.meta.regularMarketTime ?? Date.now() / 1000) * 1000)),
      points,
    };
  } catch {
    return null;
  }
}

export type EconEvent = { title: string; day: string; time: string; impact: string; forecast: string; previous: string };

/** High-impact USD events this week (CPI, NFP, FOMC…), in Amsterdam time. */
export async function getEconomicCalendar(): Promise<EconEvent[] | null> {
  if (!(await sourceOn("forexfactory"))) return null;
  try {
    const res = await fetch("https://nfs.faireconomy.media/ff_calendar_thisweek.json", {
      headers: UA,
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const list: { title: string; country: string; date: string; impact: string; forecast?: string; previous?: string }[] = await res.json();
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
    const time = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false });
    return list
      .filter((e) => e.country === "USD" && (e.impact === "High" || e.impact === "Medium"))
      .map((e) => {
        const d = new Date(e.date);
        return { title: e.title, day: day.format(d), time: time.format(d), impact: e.impact, forecast: e.forecast ?? "", previous: e.previous ?? "" };
      });
  } catch {
    return null;
  }
}

export type Headline = { headline: string; source: string; url: string; time: string; summary: string };

export async function getHeadlines(): Promise<Headline[] | null | "no-key"> {
  const key = cfg("FINNHUB_API_KEY");
  if (!key) return "no-key";
  try {
    const res = await fetch(`https://finnhub.io/api/v1/news?category=general&token=${encodeURIComponent(key)}`, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const list: { headline: string; source: string; url: string; datetime: number; summary: string }[] = await res.json();
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
    return list.slice(0, 8).map((n) => ({
      headline: n.headline,
      source: n.source,
      url: n.url,
      time: fmt.format(new Date(n.datetime * 1000)).replace("/", "-").replace(",", ""),
      summary: n.summary,
    }));
  } catch {
    return null;
  }
}
