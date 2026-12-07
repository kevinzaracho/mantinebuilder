/**
 * Start page formatting: relative and absolute dates in the UI language (es or en), using the
 * platform's Intl so no locale bundle is needed.
 */

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

/**
 * "hace 2 horas" / "2 hours ago", "ahora" / "just now". Dates in the future read as "in ...".
 * Falls back to the absolute date when the input is not a valid date.
 */
export function formatRelativeTime(iso: string, locale: string, now: number = Date.now()): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";

  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const seconds = (time - now) / 1000;

  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) {
      return formatter.format(Math.round(seconds / size), unit);
    }
  }
  return formatter.format(0, "second");
}

/** Absolute, localized date for tooltips and `<time>` titles, for example "28 oct 2026". */
export function formatAbsoluteDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}
