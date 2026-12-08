import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { money, type LimitWarning } from "@/lib/stats/trading";

/** Red bar when an account is close to its max drawdown or daily loss limit. */
export function LimitWarningBar({ warnings, link }: { warnings: LimitWarning[]; link?: boolean }) {
  if (!warnings.length) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-red-700/40 bg-red-700/10 px-5 py-3 text-sm text-red-800 dark:text-red-300">
      <TriangleAlert size={18} className="shrink-0" />
      <ul className="min-w-0 flex-1 space-y-0.5">
        {warnings.map((w) => (
          <li key={`${w.account}-${w.kind}`}>
            <span className="font-semibold">{w.account}:</span>{" "}
            {w.breached
              ? w.kind === "drawdown"
                ? "max drawdown reached. Stop trading this account."
                : "daily loss limit reached. Done for today."
              : `${money(w.left)} left of the ${w.kind === "drawdown" ? "max drawdown" : "daily loss limit"} (${money(w.limit)}). Trade small or stop for today.`}
          </li>
        ))}
      </ul>
      {link && (
        <Link href="/trading" className="shrink-0 text-xs font-medium underline underline-offset-2">
          Open trading
        </Link>
      )}
    </div>
  );
}
