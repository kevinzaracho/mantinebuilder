import { describe, it, expect } from "vite-plus/test";
import { formatAbsoluteDate, formatRelativeTime } from "./format";

const NOW = Date.parse("2026-10-28T12:00:00.000Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe("formatRelativeTime", () => {
  it("reads recent dates in English", () => {
    expect(formatRelativeTime(ago(0), "en", NOW)).toBe("now");
    expect(formatRelativeTime(ago(5 * 60 * 1000), "en", NOW)).toBe("5 minutes ago");
    expect(formatRelativeTime(ago(2 * HOUR), "en", NOW)).toBe("2 hours ago");
    expect(formatRelativeTime(ago(DAY), "en", NOW)).toBe("yesterday");
  });

  it("reads the same dates in Spanish, in the UI language", () => {
    expect(formatRelativeTime(ago(2 * HOUR), "es", NOW)).toBe("hace 2 horas");
    expect(formatRelativeTime(ago(DAY), "es", NOW)).toBe("ayer");
  });

  it("uses the largest unit that fits", () => {
    expect(formatRelativeTime(ago(40 * DAY), "en", NOW)).toBe("last month");
    expect(formatRelativeTime(ago(400 * DAY), "en", NOW)).toBe("last year");
  });

  it("returns an empty string for an invalid date", () => {
    expect(formatRelativeTime("not a date", "en", NOW)).toBe("");
  });
});

describe("formatAbsoluteDate", () => {
  it("formats the date for the locale", () => {
    expect(formatAbsoluteDate("2026-10-28T12:00:00.000Z", "en")).toMatch(/Oct/);
    expect(formatAbsoluteDate("2026-10-28T12:00:00.000Z", "es")).toMatch(/oct/);
    expect(formatAbsoluteDate("nope", "en")).toBe("");
  });
});
