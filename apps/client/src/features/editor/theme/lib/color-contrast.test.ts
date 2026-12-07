import { describe, expect, it } from "vite-plus/test";
import {
  blendOver,
  contrastRatio,
  formatContrastRatio,
  parseHexColor,
  relativeLuminance,
  toHex,
  wcagVerdict,
} from "./color-contrast";

const WHITE = { r: 255, g: 255, b: 255 };
const BLACK = { r: 0, g: 0, b: 0 };

describe("parseHexColor", () => {
  it("parses six and three digit hex colors", () => {
    expect(parseHexColor("#228be6")).toEqual({ r: 0x22, g: 0x8b, b: 0xe6 });
    expect(parseHexColor("#FFF")).toEqual(WHITE);
  });

  it("rejects anything that is not hex", () => {
    expect(parseHexColor("blue")).toBeNull();
    expect(parseHexColor("var(--mantine-color-blue-6)")).toBeNull();
    expect(parseHexColor("#12345")).toBeNull();
    expect(parseHexColor("#gggggg")).toBeNull();
  });
});

describe("toHex", () => {
  it("round trips and clamps channels", () => {
    expect(toHex({ r: 34, g: 139, b: 230 })).toBe("#228be6");
    expect(toHex({ r: 300, g: -4, b: 0.4 })).toBe("#ff0000");
  });
});

describe("contrastRatio", () => {
  it("gives 21:1 for black on white and 1:1 for identical colors", () => {
    expect(contrastRatio(WHITE, BLACK)).toBeCloseTo(21, 5);
    expect(contrastRatio(BLACK, WHITE)).toBeCloseTo(21, 5);
    expect(contrastRatio(WHITE, WHITE)).toBeCloseTo(1, 5);
  });

  it("puts Mantine blue 6 on white below the AA threshold for normal text", () => {
    const ratio = contrastRatio(parseHexColor("#228be6")!, WHITE);
    expect(ratio).toBeGreaterThan(3.5);
    expect(ratio).toBeLessThan(3.6);
  });

  it("uses the luminance formula for mid greys", () => {
    expect(relativeLuminance({ r: 128, g: 128, b: 128 })).toBeCloseTo(0.2159, 3);
  });
});

describe("blendOver", () => {
  it("composites a translucent color over a background", () => {
    expect(blendOver(BLACK, WHITE, 0.5)).toEqual({ r: 128, g: 128, b: 128 });
    expect(blendOver(BLACK, WHITE, 1)).toEqual(BLACK);
  });
});

describe("wcagVerdict", () => {
  it("separates normal and large text thresholds", () => {
    expect(wcagVerdict(3.2)).toEqual({
      ratio: 3.2,
      aaNormal: false,
      aaLarge: true,
      aaaNormal: false,
      aaaLarge: false,
    });
    expect(wcagVerdict(4.5).aaNormal).toBe(true);
    expect(wcagVerdict(4.49).aaNormal).toBe(false);
    expect(wcagVerdict(7).aaaNormal).toBe(true);
  });
});

describe("formatContrastRatio", () => {
  it("floors instead of rounding so 4.499 never reads as a pass", () => {
    expect(formatContrastRatio(4.499)).toBe("4.49:1");
    expect(formatContrastRatio(21)).toBe("21.00:1");
  });
});
