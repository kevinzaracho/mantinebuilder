import { describe, expect, it } from "vite-plus/test";
import { DAY_MS } from "@shared/constants/durations";
import {
  AI_USAGE_DEFAULT_DAYS,
  AI_USAGE_MAX_DAYS,
  parseWindowDays,
  utcDateKeys,
  windowStart,
  zeroFilledDaily,
} from "./ai-usage-series";

const NOON_2026_10_10 = Date.UTC(2026, 9, 10, 12);

describe("parseWindowDays", () => {
  it("defaults to 30 and clamps to 1..90", () => {
    expect(parseWindowDays(null)).toBe(AI_USAGE_DEFAULT_DAYS);
    expect(parseWindowDays("")).toBe(AI_USAGE_DEFAULT_DAYS);
    expect(parseWindowDays("abc")).toBe(AI_USAGE_DEFAULT_DAYS);
    expect(parseWindowDays("0")).toBe(AI_USAGE_DEFAULT_DAYS);
    expect(parseWindowDays("7")).toBe(7);
    expect(parseWindowDays("500")).toBe(AI_USAGE_MAX_DAYS);
  });
});

describe("windowStart and utcDateKeys", () => {
  it("starts on the first UTC day of a window that ends today", () => {
    const from = windowStart(NOON_2026_10_10, 3);
    expect(new Date(from).toISOString()).toBe("2026-10-08T00:00:00.000Z");
    expect(utcDateKeys(from, 3)).toEqual(["2026-10-08", "2026-10-09", "2026-10-10"]);
  });

  it("produces one key per day, in order", () => {
    const keys = utcDateKeys(NOON_2026_10_10 - DAY_MS, 2);
    expect(keys).toEqual(["2026-10-09", "2026-10-10"]);
  });
});

describe("zeroFilledDaily", () => {
  it("adds an empty entry for each day without rows and drops rows outside the window", () => {
    const from = windowStart(NOON_2026_10_10, 3);
    const series = zeroFilledDaily(
      [
        { date: "2026-10-09", requests: 4, inputTokens: 100, outputTokens: 20 },
        { date: "2025-01-01", requests: 99, inputTokens: 1, outputTokens: 1 },
      ],
      from,
      3,
    );
    expect(series).toEqual([
      { date: "2026-10-08", requests: 0, inputTokens: 0, outputTokens: 0 },
      { date: "2026-10-09", requests: 4, inputTokens: 100, outputTokens: 20 },
      { date: "2026-10-10", requests: 0, inputTokens: 0, outputTokens: 0 },
    ]);
  });
});
