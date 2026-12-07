import { describe, expect, it } from "vite-plus/test";
import { buildPlanPrompt, fallbackPagePlan, PLAN_PAGES_TOOL, parsePagePlan } from "./plan";

describe("parsePagePlan", () => {
  it("accepts one to three pages and keeps their order", () => {
    const result = parsePagePlan(
      {
        pages: [
          { name: "Home", brief: "The landing page." },
          { name: "Pricing", brief: "Three plans." },
        ],
      },
      "en",
    );
    expect(result).toEqual({
      ok: true,
      pages: [
        { name: "Home", brief: "The landing page." },
        { name: "Pricing", brief: "Three plans." },
      ],
    });
  });

  it("names the first page Home in English and Inicio in Spanish, whatever the model wrote", () => {
    const input = { pages: [{ name: "Landing", brief: "Hero and offer." }] };
    expect(parsePagePlan(input, "en")).toMatchObject({ ok: true, pages: [{ name: "Home" }] });
    expect(parsePagePlan(input, "es")).toMatchObject({ ok: true, pages: [{ name: "Inicio" }] });
  });

  it("trims names and briefs", () => {
    const result = parsePagePlan({ pages: [{ name: "  Home  ", brief: " Hero. " }] }, "en");
    expect(result).toMatchObject({ ok: true, pages: [{ name: "Home", brief: "Hero." }] });
  });

  it("refuses an empty plan and a plan longer than three pages", () => {
    expect(parsePagePlan({ pages: [] }, "en").ok).toBe(false);
    const four = Array.from({ length: 4 }, (_, index) => ({ name: `P${index}`, brief: "x" }));
    expect(parsePagePlan({ pages: four }, "en")).toMatchObject({
      ok: false,
      message: expect.stringContaining("pages"),
    });
  });

  it("refuses extra keys and blank names", () => {
    expect(parsePagePlan({ pages: [{ name: "Home", brief: "x", color: "red" }] }, "en").ok).toBe(
      false,
    );
    expect(parsePagePlan({ pages: [{ name: "  ", brief: "x" }] }, "en").ok).toBe(false);
  });
});

describe("PLAN_PAGES_TOOL", () => {
  it("validates the same input the parser accepts", () => {
    const input = { pages: [{ name: "Home", brief: "Hero." }] };
    expect(PLAN_PAGES_TOOL.input.safeParse(input).success).toBe(true);
    expect(PLAN_PAGES_TOOL.input.safeParse({ pages: [] }).success).toBe(false);
  });

  it("declares a page array of at most three items in its JSON Schema", () => {
    const properties = PLAN_PAGES_TOOL.inputSchema["properties"] as Record<
      string,
      { maxItems?: number }
    >;
    expect(properties["pages"]?.maxItems).toBe(3);
  });
});

describe("buildPlanPrompt and fallbackPagePlan", () => {
  it("asks for the plan tool by name, in the user's language", () => {
    expect(buildPlanPrompt("en")).toContain("plan_pages");
    expect(buildPlanPrompt("es")).toContain("Spanish");
  });

  it("falls back to a home page built from the request", () => {
    expect(fallbackPagePlan("  A coffee shop  ", "en")).toEqual([
      { name: "Home", brief: "A coffee shop" },
    ]);
    expect(fallbackPagePlan("   ", "es")).toEqual([{ name: "Inicio", brief: "Inicio" }]);
  });
});
