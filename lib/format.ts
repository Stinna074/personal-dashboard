/**
 * One money format for the whole dashboard: the symbol right before the number,
 * a real minus sign in front, Dutch separators. Examples: −$364, +$1.576, €1.234,56.
 */
export function formatMoney(
  v: number,
  currency: string = "EUR",
  opts: { sign?: boolean; decimals?: number; maxDecimals?: number } = {},
): string {
  const max = opts.decimals ?? opts.maxDecimals ?? 2;
  const min = opts.decimals ?? 0;
  const parts = new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: Math.min(min, max),
    maximumFractionDigits: max,
  }).formatToParts(Math.abs(v));
  const symbol = parts.find((p) => p.type === "currency")?.value ?? "";
  const number = parts
    .filter((p) => p.type === "integer" || p.type === "group" || p.type === "decimal" || p.type === "fraction")
    .map((p) => p.value)
    .join("");
  const isZero = !/[1-9]/.test(number);
  const prefix = isZero ? "" : v < 0 ? "−" : opts.sign && v > 0 ? "+" : "";
  return `${prefix}${symbol}${number}`;
}
