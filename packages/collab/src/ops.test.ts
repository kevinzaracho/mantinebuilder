import { describe, expect, it } from "vite-plus/test";
import { applyOp, docKind, isPageOp, isThemeOp } from "./ops";
import type { PageDoc, ThemeDoc } from "./types";

describe("docKind", () => {
  it("maps page and theme keys", () => {
    expect(docKind("page:abc")).toBe("page");
    expect(docKind("theme:brand")).toBe("theme");
  });

  it("throws on a key that is neither page nor theme", () => {
    expect(() => docKind("project:1" as never)).toThrow(TypeError);
  });
});

describe("isPageOp and isThemeOp", () => {
  it("recognize only their own op kinds", () => {
    expect(isPageOp({ t: "node.remove", nodeId: "a" })).toBe(true);
    expect(isPageOp({ t: "theme.set", path: ["a"] })).toBe(false);
    expect(isThemeOp({ t: "theme.replace", json: {} })).toBe(true);
    expect(isThemeOp({ t: "node.remove" })).toBe(false);
    expect(isPageOp({ t: "node.explode" })).toBe(false);
    expect(isPageOp(null)).toBe(false);
    expect(isThemeOp(undefined)).toBe(false);
  });
});

describe("applyOp", () => {
  const page: PageDoc = { nodes: [{ id: "a", type: "Box" }] };
  const theme: ThemeDoc = { json: { radius: 4 } };

  it("dispatches page ops to pages and theme ops to themes", () => {
    const removed = applyOp(page, { t: "node.remove", nodeId: "a" });
    expect(removed.nodes).toEqual([]);
    const set = applyOp(theme, { t: "theme.set", path: ["radius"], value: 8 });
    expect(set.json).toEqual({ radius: 8 });
  });

  it("is a no-op when the op kind does not match the document kind", () => {
    expect(applyOp(page, { t: "theme.set", path: ["x"], value: 1 })).toBe(page);
    expect(applyOp(theme, { t: "node.remove", nodeId: "a" })).toBe(theme);
  });

  it("is a no-op for an unknown op", () => {
    expect(applyOp(page, { t: "bogus" } as never)).toBe(page);
  });
});
