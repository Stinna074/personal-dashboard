// Small shared UI pieces.

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-line bg-card p-5 uw:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-line pb-3">
          {title && <h2 className="label-caps flex items-center gap-2 font-mono text-muted [&_svg]:text-accent">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, kicker }: { title: string; subtitle?: string; kicker?: string }) {
  return (
    <header className="mb-6">
      {kicker && <div className="label-caps mb-2 text-muted">{kicker}</div>}
      <h1 className="text-4xl leading-none md:text-5xl">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-muted">{subtitle}</p>}
    </header>
  );
}

export function ComingSoon({ title, phase, items }: { title: string; phase: number; items: string[] }) {
  return (
    <>
      <PageHeader title={title} subtitle={`Arrives in build phase ${phase}.`} />
      <Card title="What this page will do">
        <ul className="list-disc space-y-1 pl-5 text-muted">
          {items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </Card>
    </>
  );
}

/**
 * Page frame. On normal screens everything stacks. On ultrawide screens (uw)
 * the header and key numbers become a left column and the rest of the page
 * flows in a 12-column grid to the right, so less scrolling is needed.
 */
export function WidePage({ aside, children }: { aside: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-6 uw:grid uw:grid-cols-[minmax(0,1fr)_minmax(0,3.4fr)] uw:items-start uw:gap-8 uw:space-y-0">
      <div className="space-y-6 uw:sticky uw:top-10">{aside}</div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 uw:gap-8">{children}</div>
    </div>
  );
}

/** Row of stat cards: three across on tablets, stacked in the ultrawide side column. */
export const statRow = "grid grid-cols-1 gap-6 md:grid-cols-3 uw:grid-cols-1";
