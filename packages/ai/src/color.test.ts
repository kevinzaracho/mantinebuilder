import { describe, expect, it } from "vite-plus/test";
import { BASE_SHADE_INDEX, generateColorScale, isHexColor } from "./color";

describe("generateColorScale", () => {
  it("returns ten shades with the base color at shade 6", () => {
    const scale = generateColorScale("#3b5bdb");
    expect(scale).toHaveLength(10);
    expect(scale?.[BASE_SHADE_INDEX]).toBe("#3b5bdb");
  });

  it("gets lighter toward shade 0 and darker toward shade 9", () => {
    const scale = generateColorScale("#3b5bdb") ?? [];
    const brightness = (hex: string) => {
      const channels = [1, 3, 5].map((offset) =>
        Number.parseInt(hex.slice(offset, offset + 2), 16),
      );
      return channels.reduce((sum, value) => sum + value, 0);
    };
    const values = scale.map(brightness);
    for (let index = 1; index < values.length; index += 1) {
      expect(values[index]).toBeLessThan(values[index - 1] ?? 0);
    }
  });

  it("is deterministic and expands three-digit hex", () => {
    expect(generateColorScale("#abc")).toEqual(generateColorScale("#aabbcc"));
    expect(generateColorScale("#ABCDEF")).toEqual(generateColorScale("#abcdef"));
  });

  it("returns null for anything that is not a hex color", () => {
    expect(generateColorScale("blue")).toBeNull();
    expect(generateColorScale("#12345")).toBeNull();
    expect(generateColorScale("rgb(1,2,3)")).toBeNull();
  });

  it("recognizes hex colors", () => {
    expect(isHexColor("#fff")).toBe(true);
    expect(isHexColor("#ffffff")).toBe(true);
    expect(isHexColor("ffffff")).toBe(false);
  });
});
