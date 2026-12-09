import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, FileUp, PiggyBank, Repeat } from "lucide-react";
import { ensureFixedCosts } from "@/lib/money/fixed";
import { BankImport } from "@/components/money/bank-import";
import { FixedCosts } from "@/components/money/fixed-costs";
import { db } from "@/lib/db";
import { addMonths, eur, formatMonth, todayKey } from "@/lib/dates";
import { Card, PageHeader, WidePage, statRow } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { CategoryManager, SavingsGoals, TransactionForm, TransactionList } from "@/components/money/money-ui";
import { NetWorthCard } from "@/components/money/net-worth";
import { getNetWorth, netWorthHistory, saveNetWorthSnapshot } from "@/lib/net-worth";

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const params = await searchParams;
  const today = todayKey();
  const thisMonth = today.slice(0, 7);
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) && params.month <= thisMonth ? params.month : thisMonth;
  const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5));

  await ensureFixedCosts(today);
  const [categories, monthTx, sixMonthTx, goals, fixedCosts, rules] = await Promise.all([
    db.budgetCategory.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }] }),
    db.transaction.findMany({ where: { day: { startsWith: month } }, orderBy: [{ day: "desc" }, { createdAt: "desc" }] }),
    db.transaction.findMany({ where: { day: { gte: `${months[0]}-01`, lte: `${month}-31` } }, include: { category: true } }),
    db.savingsGoal.findMany({ orderBy: { name: "asc" } }),
    db.fixedCost.findMany({ orderBy: [{ active: "desc" }, { nextDay: "asc" }], include: { category: { select: { name: true } } } }),
    db.categoryRule.findMany({ orderBy: { match: "asc" }, include: { category: { select: { name: true } } } }),
  ]);
  const netWorth = await getNetWorth();
  await saveNetWorthSnapshot(netWorth);
  const nwHistory = await netWorthHistory();
  const bookedThisMonth = monthTx.filter((t) => t.fixedCostId).reduce((s, t) => s + t.amount, 0);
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

  return (
    <WidePage
      aside={
        <>
      <PageHeader
        title="Money" subtitle="Income, spending, budgets and savings."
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
          note={income ? `Savings rate ${Math.round((net / income) * 100)}%. Bars: left over per month` : "No income logged this month"}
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
              transactions={monthTx.map((t) => ({ id: t.id, day: t.day, amount: t.amount, categoryId: t.categoryId, note: t.note, counterparty: t.counterparty, fixed: !!t.fixedCostId }))}
            />
          </div>
        </Card>

        <Card title={<><FileUp size={16} /> Import from ABN AMRO</>} className="xl:col-span-5 uw:col-span-4">
          <BankImport categories={categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind }))} rules={rules.map((r) => ({ id: r.id, match: r.match, category: r.category?.name ?? null }))} />
        </Card>
        <Card title={<><Repeat size={16} /> Fixed costs and subscriptions</>} className="xl:col-span-7 uw:col-span-4">
          <FixedCosts
            today={today}
            bookedThisMonth={bookedThisMonth}
            categories={categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind }))}
            costs={fixedCosts.map((c) => ({ id: c.id, name: c.name, amount: c.amount, categoryId: c.categoryId, category: c.category.name, interval: c.interval, nextDay: c.nextDay, match: c.match, active: c.active }))}
          />
        </Card>

        <Card id="net-worth" title="Net worth" subtitle="What you own minus what you owe" className="scroll-mt-6 xl:col-span-12 uw:col-span-4">
          <NetWorthCard {...netWorth} history={nwHistory} />
        </Card>
        <Card id="savings" title="Savings goals" className="scroll-mt-6 xl:col-span-6 uw:col-span-4">
          <SavingsGoals today={today} goals={goals.map((g) => ({ id: g.id, name: g.name, target: g.target, saved: g.saved, deadline: g.deadline }))} />
        </Card>
        <Card title="Categories and budgets" className="xl:col-span-6 uw:col-span-3">
          <CategoryManager categories={categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind, monthlyBudget: c.monthlyBudget }))} />
        </Card>

    </WidePage>
  );
}
