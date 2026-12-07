import { describe, expect, it } from "vite-plus/test";
import { diffThemes, formatDiffPath } from "./theme-diff";

describe("diffThemes", () => {
  it("returns nothing for equal themes", () => {
    expect(diffThemes({ a: { b: [1, 2] } }, { a: { b: [1, 2] } })).toEqual([]);
  });

  it("reports changed leaves with their full path and top-level key", () => {
    const entries = diffThemes(
      { colors: { blue: ["#1", "#2", "#3"] }, fontFamily: "Inter" },
      { colors: { blue: ["#1", "#9", "#3"] }, fontFamily: "Inter" },
    );
    expect(entries).toEqual([
      {
        path: ["colors", "blue", "1"],
        topKey: "colors",
        from: "#2",
        to: "#9",
        kind: "changed",
      },
    ]);
    expect(formatDiffPath(entries[0]!.path)).toBe("colors.blue.1");
  });

  it("marks keys that appear or disappear", () => {
    const entries = diffThemes({ scale: 1 }, { radius: { md: "8px" } });
    expect(entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: ["scale"], kind: "removed", from: 1 }),
        expect.objectContaining({ path: ["radius", "md"], kind: "added", to: "8px" }),
      ]),
    );
  });

  it("treats a missing base as the empty theme", () => {
    const entries = diffThemes(null, { primaryColor: "teal" });
    expect(entries).toEqual([
      {
        path: ["primaryColor"],
        topKey: "primaryColor",
        from: undefined,
        to: "teal",
        kind: "added",
      },
    ]);
  });

  it("reports arrays of different length by index", () => {
    const entries = diffThemes({ spacing: { xs: 1 } }, { spacing: { xs: 1, sm: 2 } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ path: ["spacing", "sm"], kind: "added" });
  });
});
