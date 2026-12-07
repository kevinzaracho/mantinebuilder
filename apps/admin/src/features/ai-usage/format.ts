/** Display helpers for the AI usage and plans screens. The admin app is English only. */

/** A dollar amount: "—" without a price, "$0.0082" for small amounts, "$14.00" otherwise. */
export function formatUsd(value: number | null): string {
  if (value === null) return "—";
  if (value === 0) return "$0.00";
  const small = Math.abs(value) < 1;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: small ? 4 : 2,
  }).format(value);
}

/** A count with thousands separators. */
export function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

/** Short axis label for a `YYYY-MM-DD` day: "10-28". */
export function dayLabel(date: string): string {
  return date.slice(5);
}

/** A limit: "Unlimited" for null. */
export function formatLimit(value: number | null): string {
  return value === null ? "Unlimited" : formatCount(value);
}
