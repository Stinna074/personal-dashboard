// Small shared UI pieces.

export function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
  id,
}: {
  id?: string;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`glass card-shadow rounded-3xl p-5 uw:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="flex items-center gap-2 text-lg [&_svg]:text-muted">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Page title with an optional summary line and buttons on the right. */
export function PageHeader({ title, subtitle, actions }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="max-w-none text-3xl md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Pill buttons used in page headers. */
export const pillPrimary = "bg-brand inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-60";
export const pillSecondary =
  "glass inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-fg transition-colors hover:bg-card-hover";

/**
 * Page frame: header and key numbers on top, then a 12-column grid.
 * On ultrawide screens (uw) the grid gets its own spans per page, so more sits side by side.
 */
export function WidePage({ aside, children }: { aside: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-6 uw:space-y-8">
      {aside}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 uw:gap-8">{children}</div>
    </div>
  );
}

/** Row of stat cards. */
export const statRow = "grid grid-cols-1 gap-6 md:grid-cols-3 uw:gap-8";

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

/** One friendly card for a page that has no data yet: what it is for, and the first step. */
export function EmptyState({ icon, title, text, action, className = "" }: { icon: React.ReactNode; title: string; text: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={`glass card-shadow flex flex-col items-center rounded-3xl px-6 py-12 text-center ${className}`}>
      <span className="grid size-14 place-items-center rounded-full bg-accent-soft text-accent">{icon}</span>
      <h2 className="mt-4 text-xl">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}
