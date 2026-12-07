import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import type { MantineThemeOverride } from "@shared/schemas";
import { buildThemeCode } from "./code";
import { omitThemeDefaults } from "./theme-defaults";

const fullDefault = () =>
  JSON.parse(JSON.stringify(DEFAULT_THEME_SERIALIZABLE)) as MantineThemeOverride;

describe("omitThemeDefaults", () => {
  it("reduces an untouched default theme to nothing", () => {
    expect(omitThemeDefaults(fullDefault())).toEqual({});
  });

  it("keeps only what the user changed in a full theme", () => {
    const theme = fullDefault() as Record<string, unknown>;
    theme.primaryColor = "violet";
    theme.defaultRadius = "xl";

    expect(omitThemeDefaults(theme as MantineThemeOverride)).toEqual({
      primaryColor: "violet",
      defaultRadius: "xl",
    });
  });

  it("keeps a changed nested value without the siblings that are still default", () => {
    const theme = fullDefault() as Record<string, unknown>;
    theme.primaryShade = { light: 7, dark: 8 };
    theme.spacing = { ...(theme.spacing as object), md: "2rem" };

    expect(omitThemeDefaults(theme as MantineThemeOverride)).toEqual({
      primaryShade: { light: 7 },
      spacing: { md: "2rem" },
    });
  });

  it("keeps a color palette that differs by one shade, whole, and drops the default ones", () => {
    const theme = fullDefault() as { colors: Record<string, string[]> };
    const blue = [...(theme.colors.blue ?? [])];
    blue[3] = "#123456";
    theme.colors.blue = blue;
    theme.colors.brand = [
      "#fff",
      "#eee",
      "#ddd",
      "#ccc",
      "#bbb",
      "#aaa",
      "#999",
      "#888",
      "#777",
      "#666",
    ];

    const result = omitThemeDefaults(theme as unknown as MantineThemeOverride) as {
      colors: Record<string, string[]>;
    };

    expect(Object.keys(result.colors).sort()).toEqual(["blue", "brand"]);
    expect(result.colors.blue?.[3]).toBe("#123456");
  });

  it("keeps keys Mantine has no default for, such as the corner shape", () => {
    const theme = { ...fullDefault(), cornerShape: "squircle" } as MantineThemeOverride;

    expect(omitThemeDefaults(theme)).toEqual({ cornerShape: "squircle" });
  });

  it("does not change its input", () => {
    const theme = fullDefault();
    const before = JSON.stringify(theme);

    omitThemeDefaults(theme);

    expect(JSON.stringify(theme)).toBe(before);
  });
});

describe("theme code from a saved theme", () => {
  it("is short when the saved theme is the full default plus a few changes", () => {
    const theme = { ...fullDefault(), primaryColor: "grape" } as MantineThemeOverride;

    const file = buildThemeCode({ theme, language: "tsx" });

    expect(file.code).toContain('primaryColor: "grape"');
    expect(file.code.split("\n").length).toBeLessThan(12);
    expect(file.code).not.toContain("spacing");
  });
});
