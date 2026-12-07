import { describe, expect, it, vi } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";

vi.mock("@mantinebuilder/fonts", () => ({
  fetchFont: vi.fn<(id: string) => Promise<unknown>>(async (id) =>
    id === "missing"
      ? null
      : {
          id,
          family: id === "pacifico" ? "Pacifico" : "Inter",
          category: id === "pacifico" ? "handwriting" : "sans-serif",
          weights: [400, 700],
          subsets: [],
          styles: [],
          variants: {},
        },
  ),
}));

import {
  collectNodeFontIds,
  collectThemeFontIds,
  createFontResolver,
  isFontsourceId,
  loadProjectFonts,
} from "./fonts";

const node = (props: Record<string, unknown>, children?: PageNode[]): PageNode => ({
  id: "00000000-0000-4000-8000-000000000001",
  type: "Text",
  props,
  ...(children === undefined ? {} : { children }),
});

describe("font ids", () => {
  it("accepts Fontsource ids and rejects CSS stacks", () => {
    expect(isFontsourceId("open-sans")).toBe(true);
    expect(isFontsourceId("-apple-system, BlinkMacSystemFont, sans-serif")).toBe(false);
    expect(isFontsourceId(42)).toBe(false);
  });

  it("collects ids from children and slot props", () => {
    const tree = [
      node({ ff: "inter" }, [node({ ff: "lora" })]),
      node({ leftSection: node({ ff: "pacifico" }) }),
      node({ ff: "" }),
    ];
    expect([...collectNodeFontIds(tree)].sort()).toEqual(["inter", "lora", "pacifico"]);
  });

  it("collects theme font ids and skips the system stack", () => {
    expect(
      collectThemeFontIds({
        fontFamily: "inter",
        fontFamilyMonospace: "-apple-system, monospace",
        headings: { fontFamily: "lora" },
      }),
    ).toEqual(["inter", "lora"]);
    expect(collectThemeFontIds(null)).toEqual([]);
  });
});

describe("font registry", () => {
  it("loads fonts and drops the ones that cannot be fetched", async () => {
    const fonts = await loadProjectFonts(["pacifico", "missing", "inter", "inter"]);
    expect(fonts.map((font) => font.id)).toEqual(["inter", "pacifico"]);
    expect(fonts.find((font) => font.id === "pacifico")?.category).toBe("cursive");
    expect(fonts[0]?.weights).toEqual([400, 700]);
  });

  it("resolves ids to a CSS family and returns undefined for unknown ids", () => {
    const resolve = createFontResolver([
      { id: "pacifico", family: "Pacifico", category: "cursive" },
      { id: "quote", family: "It's", category: "serif" },
    ]);
    expect(resolve("pacifico")).toBe("'Pacifico', cursive");
    expect(resolve("quote")).toBe("'It\\'s', serif");
    expect(resolve("nope")).toBeUndefined();
  });
});
