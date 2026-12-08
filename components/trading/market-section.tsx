import { cookies } from "next/headers";
import { ExternalLink, TrendingDown, TrendingUp } from "lucide-react";
import { formatDay, todayKey } from "@/lib/dates";
import { getEconomicCalendar, getHeadlines, getNqQuote } from "@/lib/market";
import { Card } from "@/components/ui";
import { LineChart } from "@/components/charts/line-chart";
import { TradingViewChart } from "@/components/trading/tradingview-chart";
import Link from "next/link";

/** NQ price, Nasdaq chart, USD news calendar and headlines: what you check before the session. */
export async function MarketSection() {
  const today = todayKey();
  const dark = (await cookies()).get("theme")?.value !== "light";
  const [quote, calendar, news] = await Promise.all([getNqQuote(), getEconomicCalendar(), getHeadlines()]);
  const upcoming = calendar?.filter((e) => e.day >= today).slice(0, 8) ?? null;

  return (
    <>
        <Card title="NQ futures (NQ=F)" className="xl:col-span-4 uw:col-span-3" action={<span className="text-xs text-muted">Yahoo, ~10-15 min delayed</span>}>
          {quote ? (
            <>
              <div className="flex items-end gap-3">
                <div className="figure text-4xl">{quote.price.toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                <div className={`mb-1 flex items-center gap-1 text-sm font-medium ${quote.change >= 0 ? "text-good" : "text-danger"}`}>
                  {quote.change >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                  {quote.change >= 0 ? "+" : ""}
                  {quote.change.toLocaleString("nl-NL", { maximumFractionDigits: 2 })} ({quote.changePct.toFixed(2).replace(".", ",")}%)
                </div>
              </div>
              <p className="mt-1 text-xs text-muted">Last update {quote.time}. Change against the previous close.</p>
              {quote.points.length > 1 && (
                <div className="mt-3">
                  <LineChart points={quote.points} color={quote.change >= 0 ? "var(--good)" : "var(--danger)"} unit="number" ariaLabel="NQ today, 15-minute closes" />
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-muted">The NQ price could not be loaded right now. It comes from Yahoo Finance, which sometimes blocks requests. Try again later.</p>
          )}
        </Card>
        <Card title="Nasdaq 100 chart" className="xl:col-span-4 uw:col-span-3" action={<span className="text-xs text-muted">TradingView, NAS100 CFD</span>}>
          <TradingViewChart dark={dark} />
        </Card>
        <Card title="High-impact USD news this week" className="xl:col-span-4 uw:col-span-3" action={<span className="text-xs text-muted">Forex Factory, Amsterdam time</span>}>
          {upcoming === null ? (
            <p className="text-sm text-muted">The economic calendar could not be loaded right now.</p>
          ) : upcoming.length === 0 ? (
            <p className="text-sm text-muted">No more high or medium impact USD events this week.</p>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((e, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${e.impact === "High" ? "bg-danger" : "bg-warn"}`} title={`${e.impact} impact`} />
                  <span className="w-24 shrink-0 tabular-nums text-muted">
                    {e.day === today ? "Today" : formatDay(e.day).slice(0, 5)} {e.time}
                  </span>
                  <span className="min-w-0 flex-1">
                    {e.title}
                    {(e.forecast || e.previous) && (
                      <span className="block text-xs text-muted">
                        {e.forecast && `Forecast ${e.forecast}`}
                        {e.forecast && e.previous && ", "}
                        {e.previous && `Previous ${e.previous}`}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">● red = high impact, ● yellow = medium.</p>
        </Card>
      <Card title="Market headlines" className="xl:col-span-12" action={<span className="text-xs text-muted">Finnhub</span>}>
        {news === "no-key" ? (
          <p className="text-sm text-muted">
            Add a free Finnhub key on the <Link href="/settings#connections" className="underline underline-offset-2 hover:text-accent">Settings page</Link> to see headlines here (sign up at finnhub.io).
          </p>
        ) : news === null ? (
          <p className="text-sm text-muted">Headlines could not be loaded right now.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 uw:grid-cols-3 uwx:grid-cols-4">
            {news.map((n) => (
              <li key={n.url}>
                <a href={n.url} target="_blank" rel="noreferrer" className="group -mx-2 block rounded-lg px-2 py-3 transition-colors hover:bg-card-hover">
                  <div className="flex items-start justify-between gap-2 font-medium group-hover:text-accent">
                    {n.headline} <ExternalLink size={14} className="mt-1 shrink-0 text-muted" />
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    {n.source}, {n.time}
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
