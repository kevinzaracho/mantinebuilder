import { DAY_MS } from "@shared/constants/durations";
import { utcDayStart } from "../ai/quota";

/**
 * Pure helpers for the admin AI usage view: the UTC day window and a zero-filled daily series, so
 * the chart has a point for every day even when nothing happened that day.
 */

export const AI_USAGE_DEFAULT_DAYS = 30;
export const AI_USAGE_MAX_DAYS = 90;

/** `days` from the query: 1..90, default 30. Anything else falls back to the default. */
export function parseWindowDays(value: string | null): number {
  if (value === null || !/^\d+$/.test(value.trim())) return AI_USAGE_DEFAULT_DAYS;
  const days = Number(value.trim());
  if (days < 1) return AI_USAGE_DEFAULT_DAYS;
  return Math.min(days, AI_USAGE_MAX_DAYS);
}

/** Start (epoch ms) of the first UTC day of a window that ends with today. */
export function windowStart(now: number, days: number): number {
  return utcDayStart(now) - (days - 1) * DAY_MS;
}

/** The `YYYY-MM-DD` keys of `days` consecutive UTC days beginning at `fromMs`. */
export function utcDateKeys(fromMs: number, days: number): string[] {
  return Array.from({ length: days }, (_, index) =>
    new Date(fromMs + index * DAY_MS).toISOString().slice(0, 10),
  );
}

export interface DailyTotals {
  date: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Orders the rows by day and adds a zero entry for every day in the window that has no row. Rows
 * outside the window are dropped.
 */
export function zeroFilledDaily(
  rows: readonly DailyTotals[],
  fromMs: number,
  days: number,
): DailyTotals[] {
  const byDate = new Map(rows.map((row) => [row.date, row] as const));
  return utcDateKeys(fromMs, days).map(
    (date) => byDate.get(date) ?? { date, requests: 0, inputTokens: 0, outputTokens: 0 },
  );
}
