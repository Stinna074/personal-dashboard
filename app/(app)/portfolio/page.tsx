import { formatMoney } from "@/lib/format";
import { CalendarClock, ChartPie, Coins, TrendingUp, Wallet } from "lucide-react";
import { getPortfolio } from "@/lib/portfolio/portfolio";
import { eur } from "@/lib/dates";
import { Card, EmptyState, PageHeader, WidePage } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { LineChart } from "@/components/charts/line-chart";
import { Donut } from "@/components/charts/donut";
import { AreaSparkline } from "@/components/charts/sparkline";
import { AddHoldingButton, EditHoldingButton } from "@/components/portfolio/portfolio-ui";

// Colours for the allocation donut: the three chart colours, then softer mixes of them.
const SLICE = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)", "var(--c6)", "var(--c7)", "var(--c8)"];

const pct = (v: number | null, sign = true) => (v === null ? "–" : `${sign && v > 0 ? "+" : ""}${v.toFixed(2).replace(".", ",")}%`);
const signedEur = (v: number | null) => (v === null ? "–" : `${v > 0 ? "+" : ""}${eur(v)}`);
const tone = (v: number | null) => (v === null || v === 0 ? "" : v > 0 ? "text-good" : "text-danger");

export default async function PortfolioPage() {
  const p = await getPortfolio();
  const sorted = [...p.positions].sort((a, b) => (b.valueEur ?? 0) - (a.valueEur ?? 0));
  const best = [...p.positions].filter((x) => x.dayChangePct !== null).sort((a, b) => b.dayChangePct! - a.dayChangePct!);

  if (p.positions.length === 0) {
    return (
      <div className="space-y-6 uw:space-y-8">
        <PageHeader title="Portfolio" subtitle="Your stocks and ETFs, valued in euro with prices from Yahoo Finance." />
        <EmptyState
          icon={<ChartPie size={24} />}
          title="Add your first stock"
          text={
            <>
              Type the ticker as Yahoo Finance writes it: <b>AAPL</b> for Apple, <b>ASML.AS</b> for ASML in Amsterdam, <b>VWRL.AS</b> for the Vanguard
              All-World ETF. Then the number of shares and your average buy price.
            </>
          }
          action={<AddHoldingButton />}
        />
      </div>
    );
  }

  return (
    <WidePage
      aside={
        <>
          <PageHeader
            title="Portfolio"
            subtitle={`${p.positions.length} ${p.positions.length === 1 ? "position" : "positions"}. Prices from Yahoo Finance, delayed. All values in euro.`}
            actions={<AddHoldingButton />}
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4 uw:gap-8">
            <StatCard
              icon={<Wallet size={16} />}
              highlight
              title="Portfolio value"
              value={eur(p.valueEur)}
              note={`Invested ${eur(p.costEur)}`}
              chart={p.history.length > 1 ? { kind: "area", color: "var(--c1)", unit: " €", points: p.history.slice(-30) } : undefined}
            />
            <StatCard
              icon={<CalendarClock size={16} />}
              title="Today"
              value={signedEur(p.dayGainEur)}
              note={`${pct(p.dayGainPct)} since yesterday's close`}
              trend={p.dayGainEur ? (p.dayGainEur > 0 ? "up" : "down") : undefined}
              trendLabel={pct(p.dayGainPct)}
            />
            <StatCard
              icon={<TrendingUp size={16} />}
              title="Total gain"
              value={signedEur(p.gainEur)}
              note={`${pct(p.gainPct)} on what you put in`}
              trend={p.costEur ? (p.gainEur >= 0 ? "up" : "down") : undefined}
              trendLabel={pct(p.gainPct)}
            />
            <StatCard
              icon={<Coins size={16} />}
              title="Best today"
              value={best[0] ? best[0].symbol : "–"}
              note={best[0] ? `${best[0].name}, ${pct(best[0].dayChangePct)}` : "Add your stocks to see movers"}
            />
          </div>
        </>
      }
    >
      <Card
        className="xl:col-span-8 uw:col-span-7"
        title="Holdings"
        subtitle={p.missingPrices.length ? `No price for ${p.missingPrices.join(", ")} right now` : "Click the pencil to change shares or buy price"}
      >
        {p.positions.length === 0 ? (
          <p className="text-sm text-muted">
            No stocks yet. Click <b>Add stock</b> and type the ticker as Yahoo Finance writes it: AAPL for Apple, ASML.AS for ASML in Amsterdam,
            VWRL.AS for the Vanguard All-World ETF.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="pb-2 font-medium">Stock</th>
                  <th className="pb-2 text-right font-medium">Shares</th>
                  <th className="pb-2 text-right font-medium">Price</th>
                  <th className="pb-2 text-right font-medium">Today</th>
                  <th className="w-28 pb-2 pl-4 font-medium">1 month</th>
                  <th className="pb-2 text-right font-medium">Value</th>
                  <th className="pb-2 text-right font-medium">Gain</th>
                  <th className="pb-2 text-right font-medium">Weight</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sorted.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold">{h.symbol}</div>
                      <div className="max-w-56 truncate text-xs text-muted">{h.name}</div>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{h.quantity.toLocaleString("nl-NL")}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {h.price === null ? "–" : formatMoney(h.price, h.currency, { decimals: 2 })}
                    </td>
                    <td className={`py-2.5 text-right tabular-nums ${tone(h.dayChangePct)}`}>{pct(h.dayChangePct)}</td>
                    <td className="py-2.5 pl-4">
                      {h.closes.length > 1 && (
                        <AreaSparkline
                          points={h.closes.map((c, i) => ({ label: String(i), value: c }))}
                          color={h.closes.at(-1)! >= h.closes[0] ? "var(--good)" : "var(--danger)"}
                          max={Math.max(...h.closes) * 1.01}
                          ariaLabel={`${h.symbol} last month`}
                        />
                      )}
                    </td>
                    <td className="py-2.5 text-right font-medium tabular-nums">{h.valueEur === null ? "–" : eur(h.valueEur)}</td>
                    <td className={`py-2.5 text-right tabular-nums ${tone(h.gainEur)}`}>
                      {signedEur(h.gainEur)}
                      <div className="text-xs">{pct(h.gainPct)}</div>
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-muted">{h.weight.toFixed(0)}%</td>
                    <td className="py-2.5 pl-2 text-right">
                      <EditHoldingButton holding={{ id: h.id, symbol: h.symbol, name: h.name, quantity: h.quantity, avgPrice: h.avgPrice, currency: h.currency }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="xl:col-span-4 uw:col-span-2" title={<><ChartPie size={16} /> Allocation</>} subtitle="Share of the total value">
        {p.valueEur > 0 ? (
          <Donut
            slices={sorted.filter((h) => h.valueEur).map((h, i) => ({ label: h.symbol, value: Math.round(h.valueEur!), color: SLICE[i % SLICE.length] }))}
            centerValue={eur(p.valueEur).replace(/,\d\d$/, "")}
            centerLabel="total value"
          />
        ) : (
          <p className="text-sm text-muted">Appears once your stocks have a price.</p>
        )}
      </Card>

      <Card className="xl:col-span-12 uw:col-span-3" title="Value over time" subtitle="Saved once a day when you open this page">
        {p.history.length > 1 ? (
          <LineChart points={p.history} color="var(--c1)" unit="eur" ariaLabel="Portfolio value per day" />
        ) : (
          <p className="text-sm text-muted">The line starts after the second day you open this page.</p>
        )}
      </Card>
    </WidePage>
  );
}
