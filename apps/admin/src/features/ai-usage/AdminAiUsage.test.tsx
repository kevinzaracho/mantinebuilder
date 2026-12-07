import { afterEach, describe, expect, it } from "vite-plus/test";
import type { AdminAiUsage } from "@/types/plans";
import { queryByText } from "../../test/dom";
import { cleanup, renderScreen } from "../../test/render";
import { AdminAiUsage as AdminAiUsageScreen } from "./AdminAiUsage";

const USAGE: AdminAiUsage = {
  model: "claude-opus-5-5",
  pricing: {
    pricesAsOf: "2026-10-06",
    perMillionTokens: { inputPerMTok: 4, outputPerMTok: 20 },
  },
  window: { days: 30, from: "2026-09-29T00:00:00.000Z", to: "2026-10-28T12:00:00.000Z" },
  totals: { requests: 4, inputTokens: 1700, outputTokens: 70, estimatedCostUsd: 0.0082 },
  daily: [
    {
      date: "2026-10-27",
      requests: 1,
      inputTokens: 500,
      outputTokens: 50,
      estimatedCostUsd: 0.003,
    },
    {
      date: "2026-10-28",
      requests: 3,
      inputTokens: 1200,
      outputTokens: 20,
      estimatedCostUsd: 0.0052,
    },
  ],
  topUsers: [
    {
      userId: "u1",
      username: "ana_plans",
      email: "ana@example.com",
      requests: 3,
      inputTokens: 700,
      outputTokens: 70,
      estimatedCostUsd: 0.0042,
    },
  ],
};

const QUERY_KEY = ["admin", "ai-usage", 30] as const;

afterEach(async () => {
  await cleanup();
});

describe("AdminAiUsage", () => {
  it("shows the model, the estimate and the top users", async () => {
    const { container } = await renderScreen(<AdminAiUsageScreen />, {
      path: "/ai-usage",
      queries: [[QUERY_KEY, USAGE]],
    });

    expect(container.textContent).toContain("Model claude-opus-5-5. Prices as of 2026-10-06.");
    expect(queryByText(container, "$0.0082")).not.toBeNull();
    expect(queryByText(container, "ana_plans")).not.toBeNull();
    expect(queryByText(container, "ana@example.com")).not.toBeNull();
  });

  it("says so when nobody used AI in the window", async () => {
    const { container } = await renderScreen(<AdminAiUsageScreen />, {
      path: "/ai-usage",
      queries: [
        [
          QUERY_KEY,
          {
            ...USAGE,
            totals: { requests: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 },
            topUsers: [],
          },
        ],
      ],
    });

    expect(container.textContent).toContain("No AI requests in this window yet.");
  });

  it("offers the 7, 30 and 90 day windows with 30 selected", async () => {
    const { container } = await renderScreen(<AdminAiUsageScreen />, {
      path: "/ai-usage",
      queries: [[QUERY_KEY, USAGE]],
    });

    const labels = [...container.querySelectorAll("label")].map((label) => label.textContent);
    expect(labels).toEqual(expect.arrayContaining(["7 days", "30 days", "90 days"]));
    const checked = container.querySelector<HTMLInputElement>('input[type="radio"]:checked');
    expect(checked?.value).toBe("30");
  });
});
