import { describe, expect, it } from "vite-plus/test";
import {
  buildContrastChecks,
  countAaPasses,
  primaryShadePatch,
  primaryShadeFor,
  type ContrastThemeInput,
} from "./theme-contrast";

const BLUE = [
  "#e7f5ff",
  "#d0ebff",
  "#a5d8ff",
  "#74c0fc",
  "#4dabf7",
  "#339af0",
  "#228be6",
  "#1c7ed6",
  "#1971c2",
  "#1864ab",
];
const DARK = [
  "#c1c2c5",
  "#a6a7ab",
  "#909296",
  "#5c5f66",
  "#373a40",
  "#2c2e33",
  "#25262b",
  "#1a1b1e",
  "#141517",
  "#101113",
];

function theme(overrides: Partial<ContrastThemeInput> = {}): ContrastThemeInput {
  return {
    colors: { blue: BLUE, dark: DARK },
    primaryColor: "blue",
    primaryShade: { light: 6, dark: 8 },
    autoContrast: false,
    luminanceThreshold: 0.3,
    white: "#ffffff",
    black: "#000000",
    ...overrides,
  };
}

describe("primaryShadeFor", () => {
  it("reads the per scheme shade and falls back to Mantine defaults", () => {
    expect(primaryShadeFor(theme(), "light")).toBe(6);
    expect(primaryShadeFor(theme(), "dark")).toBe(8);
    expect(primaryShadeFor(theme({ primaryShade: 3 }), "dark")).toBe(3);
    expect(primaryShadeFor({}, "light")).toBe(6);
  });

  it("clamps out of range shades", () => {
    expect(primaryShadeFor(theme({ primaryShade: 12 }), "light")).toBe(9);
  });
});

describe("buildContrastChecks", () => {
  it("returns one check per variant with the palette colors it used", () => {
    const checks = buildContrastChecks(theme(), "light");
    expect(checks.map((check) => check.id)).toEqual(["filled", "light", "link", "body"]);
    const filled = checks.find((check) => check.id === "filled");
    expect(filled?.shade).toBe(6);
    expect(filled?.background).toBe("#228be6");
    expect(filled?.foreground).toBe("#ffffff");
  });

  it("marks white text on the default blue as failing AA normal text", () => {
    const filled = buildContrastChecks(theme(), "light").find((check) => check.id === "filled");
    expect(filled?.verdict?.aaNormal).toBe(false);
    expect(filled?.verdict?.aaLarge).toBe(true);
  });

  it("passes body text (black on white) with the top AAA score", () => {
    const body = buildContrastChecks(theme(), "light").find((check) => check.id === "body");
    expect(body?.verdict?.ratio).toBeCloseTo(21, 3);
    expect(body?.verdict?.aaaNormal).toBe(true);
    expect(body?.fix).toBeNull();
  });

  it("switches filled text to black with autoContrast on a light shade", () => {
    const checks = buildContrastChecks(
      theme({ autoContrast: true, primaryShade: { light: 1, dark: 8 } }),
      "light",
    );
    const filled = checks.find((check) => check.id === "filled");
    expect(filled?.foreground).toBe("#000000");
    expect(filled?.verdict?.aaNormal).toBe(true);
  });

  it("offers a passing shade as a quick fix for a failing filled button", () => {
    const filled = buildContrastChecks(theme(), "light").find((check) => check.id === "filled");
    expect(filled?.fix).not.toBeNull();
    expect(filled?.fix?.ratio).toBeGreaterThanOrEqual(4.5);
    // The fix should be a darker shade than 6 for white text.
    expect(filled?.fix?.shade).toBeGreaterThan(6);
  });

  it("models the dark scheme body and link colors from the dark palette", () => {
    const link = buildContrastChecks(theme(), "dark").find((check) => check.id === "link");
    expect(link?.shade).toBe(8);
    expect(link?.foreground).toBe("#4dabf7");
    expect(link?.background).toBe("#1a1b1e");
  });

  it("returns null ratios when the palette color is not hex", () => {
    const checks = buildContrastChecks(
      theme({ colors: { blue: BLUE.map(() => "oklch(60% 0.2 250)"), dark: DARK } }),
      "light",
    );
    const filled = checks.find((check) => check.id === "filled");
    expect(filled?.verdict).toBeNull();
    expect(filled?.fix).toBeNull();
  });
});

describe("primaryShadePatch", () => {
  it("changes only the requested scheme", () => {
    expect(primaryShadePatch(theme(), "light", 7)).toEqual({
      primaryShade: { light: 7, dark: 8 },
    });
    expect(primaryShadePatch(theme({ primaryShade: 5 }), "dark", 2)).toEqual({
      primaryShade: { light: 5, dark: 2 },
    });
  });
});

describe("countAaPasses", () => {
  it("counts checks that pass AA normal text", () => {
    const checks = buildContrastChecks(theme(), "light");
    const { passed, total } = countAaPasses(checks);
    expect(total).toBe(4);
    expect(passed).toBe(checks.filter((check) => check.verdict?.aaNormal).length);
  });
});
