import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { formatRelativeDate } from "./date";

const NOW = Date.parse("2026-10-29T12:00:00.000Z");
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

function ago(ms: number): string {
  return new Date(NOW - ms).toISOString();
}

describe("formatRelativeDate", () => {
  it("reads recent times in English by default", () => {
    expect(formatRelativeDate(ago(2 * HOUR), "en")).toBe("2 hours ago");
    expect(formatRelativeDate(ago(3 * DAY), "en")).toBe("3 days ago");
    expect(formatRelativeDate(ago(HOUR), "en")).toBe("1 hour ago");
  });

  it("reads them in Spanish for the UI language, never in English", () => {
    const text = formatRelativeDate(ago(2 * HOUR), "es");
    expect(text).toBe("hace 2 horas");
    expect(formatRelativeDate(ago(10 * MINUTE), "es")).toBe("hace 10 minutos");
    expect(formatRelativeDate(ago(DAY), "es")).toBe("ayer");
  });

  it("reads the last minute and future dates as now", () => {
    expect(formatRelativeDate(ago(20 * 1000), "en")).toBe("now");
    expect(formatRelativeDate(ago(-5 * MINUTE), "en")).toBe("now");
    expect(formatRelativeDate(ago(20 * 1000), "es")).toBe("ahora");
    expect(formatRelativeDate(ago(20 * 1000), "es")).not.toMatch(/just now/i);
  });

  it("falls back to the localized date for old times and to an empty string for bad input", () => {
    const old = formatRelativeDate(ago(400 * DAY), "es");
    expect(old).not.toMatch(/ago|hace/);
    expect(formatRelativeDate("not a date", "es")).toBe("");
  });

  it("follows the document language when no locale is given", () => {
    // The packages run in Node, so the document is stubbed with the one field the helper reads.
    vi.stubGlobal("document", { documentElement: { lang: "es" } });
    try {
      expect(formatRelativeDate(ago(2 * HOUR))).toBe("hace 2 horas");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
