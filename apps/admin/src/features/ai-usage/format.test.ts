import { describe, expect, it } from "vite-plus/test";
import { dayLabel, formatCount, formatLimit, formatUsd } from "./format";

describe("formatUsd", () => {
  it("shows a dash without a price and zero as zero dollars", () => {
    expect(formatUsd(null)).toBe("—");
    expect(formatUsd(0)).toBe("$0.00");
  });

  it("keeps four decimals for small amounts and two for larger ones", () => {
    expect(formatUsd(0.0082)).toBe("$0.0082");
    expect(formatUsd(14)).toBe("$14.00");
    expect(formatUsd(1234.5)).toBe("$1,234.50");
  });
});

describe("formatCount, formatLimit and dayLabel", () => {
  it("formats counts and marks unlimited limits", () => {
    expect(formatCount(1234567)).toBe("1,234,567");
    expect(formatLimit(null)).toBe("Unlimited");
    expect(formatLimit(60)).toBe("60");
  });

  it("shortens a day to month and day", () => {
    expect(dayLabel("2026-10-28")).toBe("10-28");
  });
});
