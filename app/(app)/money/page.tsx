import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, ExternalLink, PiggyBank, TrendingDown, TrendingUp } from "lucide-react";
import { db } from "@/lib/db";
import { addMonths, eur, formatDay, formatMonth, todayKey } from "@/lib/dates";
import { getEconomicCalendar, getHeadlines, getNqQuote } from "@/lib/market";
import { Card, PageHeader, WidePage, statRow } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { LineChart } from "@/components/charts/line-chart";
import { CategoryManager, SavingsGoals, TradingViewChart, TransactionForm, TransactionList } from "@/components/money/money-ui";

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const params = await searchParams;
  const today = todayKey();
  const thisMonth = today.slice(0, 7);
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) && params.month <= thisMonth ? params.month : thisMonth;
  const dark = (await cookies()).get("theme")?.value !== "light";
  const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5));

  const [categories, monthTx, sixMonthTx, goals, quote, calendar, news] = await Promise.all([
    db.budgetCategory.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }] }),
    db.transaction.findMany({ where: { day: { startsWith: month } }, orderBy: [{ day: "desc" }, { createdAt: "desc" }] }),
    db.transaction.findMany({ where: { day: { gte: `${months[0]}-01`, lte: `${month}-31` } }, include: { category: true } }),
    db.savingsGoal.findMany({ orderBy: { name: "asc" } }),
    getNqQuote(),
    getEconomicCalendar(),
    getHeadlines(),
  ]);
  const kindOf = (id: string) => categories.find((c) => c.id === id)?.kind;
  const income = monthTx.filter((t) => kindOf(t.categoryId) === "income").reduce((s, t) => s + t.amount, 0);
  const expenses = monthTx.filter((t) => kindOf(t.categoryId) === "expense").reduce((s, t) => s + t.amount, 0);
  const net = income - expenses;
  const perMonth = months.map((m) => {
    const list = sixMonthTx.filter((t) => t.day.startsWith(m));
    const inc = list.filter((t) => t.category.kind === "income").reduce((s, t) => s + t.amount, 0);
    const exp = list.filter((t) => t.category.kind === "expense").reduce((s, t) => s + t.amount, 0);
    return { label: formatMonth(m), income: Math.round(inc), expenses: Math.round(exp), net: Math.round(inc - exp) };
  });
  const expenseCats = categories
    .filter((c) => c.kind === "expense")
    .map((c) => ({ ...c, spent: monthTx.filter((t) => t.categoryId === c.id).reduce((s, t) => s + t.amount, 0) }))
    .sort((a, b) => b.spent - a.spent);
  const maxSpent = Math.max(...expenseCats.map((c) => Math.max(c.spent, c.monthlyBudget ?? 0)), 1);
  const upcoming = calendar?.filter((e) => e.day >= today).slice(0, 8) ?? null;

  return (
    <WidePage
      aside={
        <>
      <PageHeader
        title="Money" subtitle="Budget, savings and the NQ market."
        actions={
          <div className="glass flex items-center gap-1 rounded-full p-1">
          <Link href={`/money?month=${addMonths(month, -1)}`} aria-label="Previous month" className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
            <ChevronLeft size={18} />
          </Link>
          <span className="min-w-36 text-center font-semibold">{formatMonth(month)}</span>
          {month < thisMonth ? (
            <Link href={`/money?month=${addMonths(month, 1)}`} aria-label="Next month" className="rounded-full p-1.5 text-muted hover:bg-card-hover hover:text-fg">
              <ChevronRight size={18} />
            </Link>
          ) : (
            <span className="w-[30px]" />
          )}
    </div>
  }
/>

      <div className={statRow}>
        <StatCard icon={<ArrowDownLeft size={16} />} title="Income" value={eur(income)} note="Bars: income per month (6 months)" chart={{ kind: "bar", color: "var(--c2)", unit: " €", points: perMonth.map((m) => ({ label: m.label, value: m.income })) }} />
        <StatCard icon={<ArrowUpRight size={16} />} title="Expenses" value={eur(expenses)} note="Bars: expenses per month (6 months)" chart={{ kind: "bar", color: "var(--c3)", unit: " €", points: perMonth.map((m) => ({ label: m.label, value: m.expenses })) }} />
        <StatCard
          icon={<PiggyBank size={16} />}
          highlight
          title="Left over"
          value={eur(net)}
          note={income ? `Savings rate ${Math.round((net / income) * 100)}% · bars: left over per month` : "No income logged this month"}
          trend={income ? (net >= 0 ? "up" : "down") : undefined}
          trendLabel={net >= 0 ? "surplus" : "deficit"}
          chart={{ kind: "bar", color: "var(--c1)", unit: " €", points: perMonth.map((m) => ({ label: m.label, value: Math.max(m.net, 0) })) }}
        />
      </div>
        </>
      }
    >
        <Card title="Spending by category" className="xl:col-span-5 uw:col-span-3">
          <ul className="space-y-3">
            {expenseCats.map((c) => {
              const over = c.monthlyBudget !== null && c.spent > c.monthlyBudget;
              return (
                <li key={c.id}>
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <span className="font-medium">{c.name}</span>
                    <span className={`tabular-nums ${over ? "font-medium text-danger" : "text-muted"}`}>
                      {eur(c.spent)}
                      {c.monthlyBudget !== null && ` / ${eur(c.monthlyBudget)}`}
                    </span>
                  </div>
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-line">
                    <div className={`h-full rounded-full ${over ? "bg-danger" : "bg-[var(--c3)]"}`} style={{ width: `${(c.spent / maxSpent) * 100}%` }} />
                    {c.monthlyBudget !== null && <div className="absolute inset-y-0 w-0.5 bg-fg/70" style={{ left: `${(c.monthlyBudget / maxSpent) * 100}%` }} title="Budget" />}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-muted">The thin line is your monthly budget for that category.</p>
        </Card>
        <Card title="Add a transaction" className="xl:col-span-3 uw:col-span-2">
          <TransactionForm today={today} categories={categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind, monthlyBudget: c.monthlyBudget }))} />
        </Card>
        <Card title="This month" className="xl:col-span-4 uw:col-span-3">
          <div className="max-h-96 overflow-y-auto pr-1">
            <TransactionList
              categories={categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind, monthlyBudget: c.monthlyBudget }))}
              transactions={monthTx.map((t) => ({ id: t.id, day: t.day, amount: t.amount, categoryId: t.categoryId, note: t.note }))}
            />
          </div>
        </Card>

        <Card title="Savings goals" className="xl:col-span-6 uw:col-span-4">
          <SavingsGoals today={today} goals={goals.map((g) => ({ id: g.id, name: g.name, target: g.target, saved: g.saved, deadline: g.deadline }))} />
        </Card>
        <Card title="Categories and budgets" className="xl:col-span-6 uw:col-span-3">
          <CategoryManager categories={categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind, monthlyBudget: c.monthlyBudget }))} />
        </Card>

      {/* Market snapshot */}
      <h2 className="border-b-2 border-fg pb-2 pt-4 text-3xl xl:col-span-12 uw:hidden">Market</h2>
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
              <p className="mt-1 text-xs text-muted">Last update {quote.time} · change vs previous close</p>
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
        <Card title="Nasdaq 100 chart" className="xl:col-span-4 uw:col-span-3" action={<span className="text-xs text-muted">TradingView · NAS100 CFD</span>}>
          <TradingViewChart dark={dark} />
        </Card>
        <Card title="High-impact USD news this week" className="xl:col-span-4 uw:col-span-3" action={<span className="text-xs text-muted">Forex Factory · Amsterdam time</span>}>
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
                        {e.forecast && e.previous && " · "}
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
            Add a free <code>FINNHUB_API_KEY</code> to <code>.env.local</code> to see headlines here (sign up at finnhub.io, then restart the app).
          </p>
        ) : news === null ? (
          <p className="text-sm text-muted">Headlines could not be loaded right now.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 uw:grid-cols-3 uwx:grid-cols-4">
            {news.map((n) => (
              <li key={n.url}>
                <a href={n.url} target="_blank" rel="noreferrer" className="group block rounded-xl border border-line p-3 hover:bg-card-hover">
                  <div className="flex items-start justify-between gap-2 font-medium group-hover:text-accent">
                    {n.headline} <ExternalLink size={14} className="mt-1 shrink-0 text-muted" />
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    {n.source} · {n.time}
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </WidePage>
  );
}
