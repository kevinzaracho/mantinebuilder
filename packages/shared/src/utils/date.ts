/**
 * Date formatting utilities
 */

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

/** The document's language (the app keeps it in step with the UI language), or English. */
function documentLocale(): string {
  return (typeof document !== "undefined" && document.documentElement.lang) || "en";
}

/**
 * Format a date as a relative time in the UI language, for example "2 hours ago" or "hace 2
 * horas". Within the last minute, and for dates in the future, it reads "now". Older than a year,
 * it is the localized date.
 *
 * The language defaults to the document's `lang`, which the app sets from the UI language.
 *
 * @example
 * formatRelativeDate("2024-12-01T10:00:00Z", "es")
 * // Returns "hace 2 horas" if it's 12:00
 */
export function formatRelativeDate(
  dateString: string | Date,
  locale: string = documentLocale(),
): string {
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  const time = date.getTime();
  if (Number.isNaN(time)) return "";

  const seconds = (time - Date.now()) / 1000;
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (seconds > -60) return formatter.format(0, "second");

  for (const [unit, size] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= size) {
      return formatter.format(Math.round(seconds / size), unit);
    }
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

/**
 * Format a date as a localized date string
 *
 * @example
 * formatDate("2024-12-01T10:00:00Z")
 * // Returns "12/1/2024" or equivalent based on locale
 */
export function formatDate(
  dateString: string | Date,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  return date.toLocaleDateString(undefined, options);
}

/**
 * Format a date as a localized date and time string
 *
 * @example
 * formatDateTime("2024-12-01T10:00:00Z")
 * // Returns "12/1/2024, 10:00 AM" or equivalent based on locale
 */
export function formatDateTime(
  dateString: string | Date,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  return date.toLocaleString(undefined, options);
}

/**
 * Format a date as ISO string (YYYY-MM-DD)
 */
export function formatISODate(dateString: string | Date): string {
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  return date.toISOString().split("T")[0]!;
}

/**
 * Check if a date is today
 */
export function isToday(dateString: string | Date): boolean {
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

/**
 * Check if a date is yesterday
 */
export function isYesterday(dateString: string | Date): boolean {
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  );
}
