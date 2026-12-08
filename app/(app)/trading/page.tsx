import Link from "next/link";
import { Suspense } from "react";
import { MarketSection } from "@/components/trading/market-section";
import { AlertTriangle, DollarSign, Gauge, ListChecks, Lock, ShieldCheck, Target } from "lucide-react";
import { db } from "@/lib/db";
import { addDays, shortDayLabel, todayKey } from "@/lib/dates";
import { accountStats, limitWarnings, money, pnlCurve } from "@/lib/stats/trading";
import { LimitWarningBar } from "@/components/trading/limit-warning";
import { PreTradeChecklist } from "@/components/trading/pre-trade-checklist";
import { Card, PageHeader, WidePage, statRow } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { LineChart } from "@/components/charts/line-chart";
import { AddTradeButton, TradeJournal } from "@/components/trading/journal";
import { AccountManager, ListManager } from "@/components/trading/account-manager";

type Search = { account?: string; range?: string };
const RANGES = { month: "This month", "30d": "Last 30 days", "90d": "Last 90 days", all: "All time" } as const;

export default async function TradingPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const today = todayKey();
  const range = (params.range && params.range in RANGES ? params.range : "30d") as keyof typeof RANGES;
  const from = range === "month" ? `${today.slice(0, 7)}-01` : range === "30d" ? addDays(today, -29) : range === "90d" ? addDays(today, -89) : "0000-00-00";

  const [accounts, setups, mistakes, allTrades] = await Promise.all([
    db.tradingAccount.findMany({ orderBy: [{ active: "desc" }, { createdAt: "asc" }] }),
    db.setup.findMany({ orderBy: { name: "asc" } }),
    db.mistake.findMany({ orderBy: { name: "asc" } }),
    db.trade.findMany({ include: { mistakes: true }, orderBy: [{ day: "desc" }, { time: "desc" }, { createdAt: "desc" }] }),
  ]);
  const active = accounts.filter((a) => a.active);
  const selected = accounts.find((a) => a.id === params.account) ?? null;
  const scoped = allTrades.filter((t) => !selected || t.accountId === selected.id);
  const trades = scoped.filter((t) => t.day >= from);

  const href = (change: Search) => {
    const next = { account: selected?.id, range, ...change };
    const q = new URLSearchParams();
    if (next.account) q.set("account", next.account);
    if (next.range && next.range !== "30d") q.set("range", next.range);
    return `/trading${q.toString() ? `?${q}` : ""}`;
  };

  // Headline numbers for the chosen period.
  const net = trades.reduce((s, t) => s + t.pnl, 0);
  const wins = trades.filter((t) => t.pnl > 0).length;
  const winRate = trades.length ? Math.round((wins / trades.length) * 100) : 0;
  const rs = trades.map((t) => t.rMultiple).filter((r): r is number => r !== null);
  const avgR = rs.length ? rs.reduce((s, r) => s + r, 0) / rs.length : null;
  const curve = pnlCurve(trades);
  const days = [...new Set(trades.map((t) => t.day))].sort();
  const perDayCount = days.map((d) => ({ label: shortDayLabel(d), value: trades.filter((t) => t.day === d).length }));
  const winRateByDay = days.map((d) => {
    const list = trades.filter((t) => t.day === d);
    return { label: shortDayLabel(d), value: Math.round((list.filter((t) => t.pnl > 0).length / list.length) * 100) };
  });

  // Mistakes in the period: how often, what they cost, when last.
  const mistakeStats = mistakes
    .map((m) => {
      const hit = trades.filter((t) => t.mistakes.some((x) => x.mistakeId === m.id));
      return { id: m.id, name: m.name, count: hit.length, cost: hit.reduce((s, t) => s + t.pnl, 0), last: hit[0]?.day ?? null };
    })
    .filter((m) => m.count > 0)
    .sort((a, b) => b.count - a.count || a.cost - b.cost);
  const ruleBroken = trades.filter((t) => t.ruleBroken);
  const cleanPnl = trades.filter((t) => !t.ruleBroken).reduce((s, t) => s + t.pnl, 0);

  // Setups
  const setupStats = setups
    .map((s) => {
      const list = trades.filter((t) => t.setupId === s.id);
      const r = list.map((t) => t.rMultiple).filter((x): x is number => x !== null);
      return {
        name: s.name,
        count: list.length,
        winRate: list.length ? Math.round((list.filter((t) => t.pnl > 0).length / list.length) * 100) : 0,
        pnl: list.reduce((sum, t) => sum + t.pnl, 0),
        avgR: r.length ? r.reduce((a, b) => a + b, 0) / r.length : null,
      };
    })
    .filter((s) => s.count > 0)
    .sort((a, b) => b.pnl - a.pnl);

  const options = {
    accounts: active.map((a) => ({ id: a.id, name: a.name })),
    setups: setups.map((s) => ({ id: s.id, name: s.name })),
    mistakes: mistakes.map((m) => ({ id: m.id, name: m.name })),
    today,
  };
  const accountCards = (selected ? [selected] : active).map((a) => ({
    account: a,
    stats: accountStats(a, allTrades.filter((t) => t.accountId === a.id), today),
  }));
  const warnings = accounts.flatMap((a) => limitWarnings(a, accountStats(a, allTrades.filter((t) => t.accountId === a.id), today)));
  const chip = (on: boolean) =>
    `rounded-full px-3 py-1 text-xs transition-colors ${on ? "bg-brand font-medium" : "border border-line text-muted hover:bg-card-hover hover:text-fg"}`;

  return (
    <WidePage
      aside={
        <>
      <PageHeader title="Trading" subtitle="NQ and MNQ trade journal with prop account risk." actions={<AddTradeButton {...options} />} />

      <LimitWarningBar warnings={warnings} />

      {/* Filters: one row above the charts */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Link href={href({ account: undefined })} className={chip(!selected)}>
          All accounts
        </Link>
        {accounts.map((a) => (
          <Link key={a.id} href={href({ account: a.id })} className={chip(selected?.id === a.id)}>
            {a.name}
          </Link>
        ))}
        <span className="mx-2 h-5 w-px bg-line" />
        {Object.entries(RANGES).map(([k, v]) => (
          <Link key={k} href={href({ range: k })} className={chip(range === k)}>
            {v}
          </Link>
        ))}
      </div>

      <div className={statRow}>
        <StatCard
          icon={<DollarSign size={16} />}
          highlight
          title="Net P&L"
          value={money(net, { sign: true })}
          note={`${trades.length} trades · ${RANGES[range].toLowerCase()}`}
          trend={trades.length ? (net >= 0 ? "up" : "down") : undefined}
          trendLabel={net >= 0 ? "profit" : "loss"}
          chart={{ kind: "area", color: "var(--c1)", unit: " $", points: curve.length ? curve : [{ label: "–", value: 0 }, { label: "–", value: 0 }] }}
        />
        <StatCard
          icon={<Target size={16} />}
          title="Win rate"
          value={`${winRate}%`}
          note={`${wins} wins · ${trades.length - wins} losses or break-even · bars: win rate per day`}
          chart={{ kind: "bar", color: "var(--c2)", unit: "%", points: winRateByDay.length ? winRateByDay : [{ label: "–", value: 0 }] }}
        />
        <StatCard
          icon={<Gauge size={16} />}
          title="Average R"
          value={avgR !== null ? `${avgR.toFixed(2).replace(".", ",")}R` : "–"}
          note={`Over ${rs.length} trades with an R-multiple · bars: trades per day`}
          chart={{ kind: "bar", color: "var(--c3)", unit: " trades", points: perDayCount.length ? perDayCount : [{ label: "–", value: 0 }] }}
        />
      </div>
        </>
      }
    >
      {/* Account risk */}
      {accountCards.length === 0 ? (
        <Card title="Accounts" className="xl:col-span-12 uw:col-span-6">
          <p className="text-sm text-muted">Add your prop account below to start logging trades.</p>
        </Card>
      ) : (
        <div className={`grid gap-6 xl:col-span-12 uw:col-span-6 ${accountCards.length > 1 ? "lg:grid-cols-2 uw:grid-cols-1 uwx:grid-cols-2" : ""}`}>
          {accountCards.map(({ account: a, stats: s }) => {
            const ddUsed = Math.min(Math.max(1 - s.distanceToMll / a.maxDrawdown, 0), 1);
            const danger = s.distanceToMll <= a.maxDrawdown * 0.25;
            const dllUsed = a.dailyLossLimit ? Math.min(Math.max(-Math.min(s.todayPnl, 0) / a.dailyLossLimit, 0), 1) : 0;
            return (
              <Card
                key={a.id}
                title={a.name}
                action={
                  s.locked ? (
                    <span className="flex items-center gap-1 rounded-full bg-good/15 px-2.5 py-0.5 text-xs font-medium text-good">
                      <Lock size={12} /> Drawdown locked
                    </span>
                  ) : danger ? (
                    <span className="flex items-center gap-1 rounded-full bg-danger/15 px-2.5 py-0.5 text-xs font-medium text-danger">
                      <AlertTriangle size={12} /> Close to limit
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 rounded-full bg-good/15 px-2.5 py-0.5 text-xs font-medium text-good">
                      <ShieldCheck size={12} /> Safe
                    </span>
                  )
                }
              >
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Metric label="Balance" value={money(s.balance)} />
                  <Metric label="Net P&L" value={money(s.netPnl, { sign: true })} tone={s.netPnl >= 0 ? "good" : "bad"} />
                  <Metric label="Today" value={money(s.todayPnl, { sign: true })} tone={s.todayPnl >= 0 ? "good" : "bad"} />
                  <Metric label="Win rate · avg R" value={`${s.winRate}% · ${s.avgR !== null ? s.avgR.toLocaleString("nl-NL") + "R" : "–"}`} />
                </div>
                <div className="mt-5 space-y-4">
                  <RiskBar
                    label="Distance to max loss limit"
                    value={`${money(s.distanceToMll)} left · limit at ${money(s.maxLossLimit)}`}
                    used={ddUsed}
                  />
                  {a.dailyLossLimit ? (
                    <RiskBar label="Daily loss limit" value={`${money(s.dailyLossLeft ?? 0)} of ${money(a.dailyLossLimit)} left today`} used={dllUsed} />
                  ) : (
                    <p className="text-xs text-muted">No daily loss limit set for this account. You can add one under Accounts.</p>
                  )}
                </div>
                <div className="mt-4">
                  <LineChart
                    points={s.curve}
                    color="var(--c1)"
                    reference={{ value: s.maxLossLimit, label: "Max loss limit", color: "var(--danger)" }}
                    ariaLabel={`${a.name} balance after each trading day`}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card
        className="xl:col-span-12 uw:col-span-6"
        title={
          <>
            <ListChecks size={16} /> Pre-trade checklist
          </>
        }
        subtitle="Pick the setup you're about to take and tick every point before you enter."
      >
        <PreTradeChecklist setups={setups.map((s) => ({ id: s.id, name: s.name, checklist: s.checklist ? s.checklist.split("\n") : [] }))} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2 xl:col-span-12 uw:col-span-6">
        <Card title="Recurring mistakes" action={<span className="text-xs text-muted">{RANGES[range]}</span>}>
          {mistakeStats.length === 0 ? (
            <p className="text-sm text-muted">No mistakes tagged in this period.</p>
          ) : (
            <ul className="space-y-3">
              {mistakeStats.map((m) => (
                <li key={m.id}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{m.name}</span>
                    <span className="text-xs text-muted">
                      {m.count}× · cost {money(m.cost)} · last {m.last?.split("-").reverse().join("-")}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-[var(--c3)]" style={{ width: `${(m.count / mistakeStats[0].count) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
            <Metric label="Trades with a rule broken" value={`${ruleBroken.length} of ${trades.length}`} />
            <Metric label="P&L when you followed the rules" value={money(cleanPnl, { sign: true })} tone={cleanPnl >= 0 ? "good" : "bad"} />
          </div>
        </Card>

        <Card title="Setups" action={<span className="text-xs text-muted">{RANGES[range]}</span>}>
          {setupStats.length === 0 ? (
            <p className="text-sm text-muted">No trades with a setup in this period.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="pb-2 font-medium">Setup</th>
                  <th className="pb-2 text-right font-medium">Trades</th>
                  <th className="pb-2 text-right font-medium">Win rate</th>
                  <th className="pb-2 text-right font-medium">Avg R</th>
                  <th className="pb-2 text-right font-medium">P&L</th>
                </tr>
              </thead>
              <tbody>
                {setupStats.map((s) => (
                  <tr key={s.name} className="border-t border-line/60">
                    <td className="py-2">{s.name}</td>
                    <td className="py-2 text-right tabular-nums">{s.count}</td>
                    <td className="py-2 text-right tabular-nums">{s.winRate}%</td>
                    <td className="py-2 text-right tabular-nums">{s.avgR !== null ? `${s.avgR.toFixed(2).replace(".", ",")}R` : "–"}</td>
                    <td className={`py-2 text-right font-medium tabular-nums ${s.pnl >= 0 ? "text-good" : "text-danger"}`}>{money(s.pnl, { sign: true })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Suspense
        fallback={
          <Card title="Market" className="xl:col-span-12">
            <p className="text-sm text-muted">Loading NQ price and news…</p>
          </Card>
        }
      >
        <MarketSection />
      </Suspense>

      <Card className="xl:col-span-12" title="Journal" action={<span className="text-xs text-muted">{trades.length} trades</span>}>
        <TradeJournal
          trades={trades.map((t) => ({
            id: t.id,
            day: t.day,
            time: t.time,
            accountId: t.accountId,
            instrument: t.instrument,
            direction: t.direction,
            setupId: t.setupId,
            entry: t.entry,
            exit: t.exit,
            contracts: t.contracts,
            pnl: t.pnl,
            rMultiple: t.rMultiple,
            screenshot: t.screenshot,
            emotions: t.emotions,
            ruleBroken: t.ruleBroken,
            notes: t.notes,
            mistakeIds: t.mistakes.map((m) => m.mistakeId),
          }))}
          {...options}
          accounts={accounts.map((a) => ({ id: a.id, name: a.name }))}
        />
      </Card>

      <div className="grid gap-6 lg:grid-cols-3 xl:col-span-12 uw:grid-cols-12">
        <Card title="Accounts" className="lg:col-span-3 uw:col-span-6">
          <AccountManager accounts={accounts} />
        </Card>
        <Card title="Setups list" className="lg:col-span-1 uw:col-span-3">
          <ListManager kind="setup" items={options.setups} />
        </Card>
        <Card title="Mistakes list" className="lg:col-span-2 uw:col-span-3">
          <ListManager kind="mistake" items={options.mistakes} />
        </Card>
      </div>
    </WidePage>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-0.5 font-semibold tabular-nums ${tone === "good" ? "text-good" : tone === "bad" ? "text-danger" : ""}`}>{value}</div>
    </div>
  );
}

function RiskBar({ label, value, used }: { label: string; value: string; used: number }) {
  const color = used >= 0.75 ? "bg-danger" : used >= 0.5 ? "bg-warn" : "bg-good";
  return (
    <div>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-xs text-muted">{value}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-line" title={`${Math.round(used * 100)}% used`}>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(used * 100, 2)}%` }} />
      </div>
      <div className="mt-0.5 text-right text-[11px] text-muted">{Math.round(used * 100)}% used</div>
    </div>
  );
}
