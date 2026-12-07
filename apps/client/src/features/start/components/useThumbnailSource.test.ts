import { describe, it, expect } from "vite-plus/test";
import { latestPage, normalizePageNodes, resolveCanvasBackground } from "./useThumbnailSource";

describe("latestPage", () => {
  it("picks the page updated most recently, whatever the list order", () => {
    const pages = [
      { id: "old", updatedAt: "2026-10-01T10:00:00.000Z" },
      { id: "newest", updatedAt: "2026-10-20T08:30:00.000Z" },
      { id: "middle", updatedAt: "2026-10-10T12:00:00.000Z" },
    ];
    expect(latestPage(pages)?.id).toBe("newest");
  });

  it("returns undefined when there are no pages", () => {
    expect(latestPage([])).toBeUndefined();
    expect(latestPage(undefined)).toBeUndefined();
  });
});

describe("normalizePageNodes and resolveCanvasBackground", () => {
  it("wraps a single legacy node in an array and drops empty values", () => {
    expect(normalizePageNodes(null)).toEqual([]);
    expect(normalizePageNodes({ id: "n1", type: "Box" } as never)).toHaveLength(1);
  });

  it("maps the editor's body background to a CSS variable", () => {
    expect(resolveCanvasBackground("body")).toBe("var(--mantine-color-body)");
    expect(resolveCanvasBackground(undefined)).toBe("var(--mantine-color-body)");
    expect(resolveCanvasBackground("#fff")).toBe("#fff");
  });
});
