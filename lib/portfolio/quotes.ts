import "server-only";
import { sourceOn } from "@/lib/sources";

// Stock prices from Yahoo Finance's chart endpoint (unofficial, free, no key, delayed).
// Each symbol is fetched on its own, so one bad ticker does not break the rest.

const UA = { "User-Agent": "Mozilla/5.0 (personal dashboard)" };

export type StockQuote = {
  symbol: string;
  name: string | null;
  currency: string;
  price: number;
  prevClose: number;
  closes: number[]; // daily closes, last month
};

export async function getStockQuote(symbol: string): Promise<StockQuote | null> {
  if (!(await sourceOn("yahoo"))) return null;
  try {
    const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1mo`, {
      headers: UA,
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const r = json.chart?.result?.[0];
    const price: number | undefined = r?.meta?.regularMarketPrice;
    if (!price) return null;
    const closes: (number | null)[] = r.indicators?.quote?.[0]?.close ?? [];
    const clean = closes.filter((c): c is number => typeof c === "number");
    // Previous close: the close before today's bar when there is one.
    const prevClose: number = clean.length >= 2 ? clean.at(-2)! : (r.meta.chartPreviousClose ?? price);
    let currency: string = r.meta.currency ?? "USD";
    let factor = 1;
    // London prices come in pence (GBp): turn them into pounds.
    if (currency === "GBp" || currency === "GBX") {
      currency = "GBP";
      factor = 0.01;
    }
    return {
      symbol,
      name: r.meta.longName ?? r.meta.shortName ?? null,
      currency,
      price: price * factor,
      prevClose: prevClose * factor,
      closes: clean.map((c) => c * factor),
    };
  } catch {
    return null;
  }
}

/** How many units of `currency` one euro buys (1 for EUR). Null when the rate can't be loaded. */
export async function eurRate(currency: string): Promise<number | null> {
  if (currency === "EUR") return 1;
  const q = await getStockQuote(`EUR${currency}=X`);
  return q?.price ?? null;
}
