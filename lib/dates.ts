import { formatMoney } from "@/lib/format";
// Date helpers. Everything uses Europe/Amsterdam time, dd-mm-yyyy and a 24-hour clock.

// Every day in the dashboard follows this time zone. Set NEXT_PUBLIC_TIME_ZONE in .env.local
// (before building) to use another one, e.g. Europe/Brussels.
export const TIME_ZONE = validZone(process.env.NEXT_PUBLIC_TIME_ZONE) ?? "Europe/Amsterdam";

/** A misspelled zone would crash every date on every page, so it falls back to the default instead. */
function validZone(zone: string | undefined): string | null {
  if (!zone?.trim()) return null;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: zone.trim() });
    return zone.trim();
  } catch {
    return null;
  }
}

/** "YYYY-MM-DD" for a moment in Amsterdam time (defaults to now). */
export function dayKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function todayKey(): string {
  return dayKey(new Date());
}

/** Adds days to a "YYYY-MM-DD" key. */
export function addDays(day: string, amount: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + amount));
  return date.toISOString().slice(0, 10);
}

/** "2026-12-07" -> "07-12-2026" */
export function formatDay(day: string): string {
  const [y, m, d] = day.split("-");
  return `${d}-${m}-${y}`;
}

/** "Monday 07-12-2026" */
export function formatDayLong(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
  return `${weekday} ${formatDay(day)}`;
}

/** "14:05" in Amsterdam time. */
export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Current hour (0-23) in Amsterdam. */
export function amsterdamHour(date: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      hour: "2-digit",
      hour12: false,
    }).format(date),
  );
}

export function greeting(date: Date = new Date()): string {
  const h = amsterdamHour(date);
  if (h < 6) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/** Day of the year (1-366) for a "YYYY-MM-DD" key. */
export function dayOfYear(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  const start = Date.UTC(y, 0, 1);
  return Math.floor((Date.UTC(y, m - 1, d) - start) / 86_400_000) + 1;
}

/** Monday of the week that contains `day` ("YYYY-MM-DD"). */
export function weekStart(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
}

/** Short label like "Mon 07-12". */
export function shortDayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  return `${weekday} ${formatDay(day).slice(0, 5)}`;
}

/** Number of days in a month ("YYYY-MM"). */
export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** "2026-12" -> "December 2026" */
export function formatMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function addMonths(month: string, amount: number): string {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + amount, 1));
  return date.toISOString().slice(0, 7);
}

/** "€1.234,56", "−€12,00" */
export const eur = (v: number) => formatMoney(v, "EUR", { decimals: 2 });

/** Current time in ms. Wrapped so server components can read the clock explicitly. */
export function nowMs(): number {
  return Date.now();
}
