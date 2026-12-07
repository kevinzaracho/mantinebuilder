import { describe, expect, it } from "vite-plus/test";
import { estimateCostUsd, priceFor } from "./pricing";

describe("priceFor", () => {
  it("knows the configured default model and returns null for unknown ones", () => {
    expect(priceFor("claude-opus-5-5")).toEqual({ inputPerMTok: 4, outputPerMTok: 20 });
    expect(priceFor("claude-haiku-5-5")).toEqual({ inputPerMTok: 0.1, outputPerMTok: 0.5 });
    expect(priceFor("claude-unknown-9")).toBeNull();
    expect(priceFor("constructor")).toBeNull();
  });
});

describe("estimateCostUsd", () => {
  it("prices input and output per million tokens", () => {
    const price = priceFor("claude-opus-5-5");
    // 1M input at $4 plus 500k output at $20 per MTok.
    expect(estimateCostUsd({ inputTokens: 1_000_000, outputTokens: 500_000 }, price)).toBe(14);
  });

  it("returns zero for no tokens and null without a price", () => {
    expect(estimateCostUsd({ inputTokens: 0, outputTokens: 0 }, priceFor("claude-opus-5-5"))).toBe(
      0,
    );
    expect(estimateCostUsd({ inputTokens: 10, outputTokens: 10 }, null)).toBeNull();
  });

  it("rounds to micro-dollars", () => {
    // 0.6 micro-dollars rounds to one.
    const price = priceFor("claude-haiku-5-5");
    expect(estimateCostUsd({ inputTokens: 1, outputTokens: 1 }, price)).toBe(0.000001);
  });
});
