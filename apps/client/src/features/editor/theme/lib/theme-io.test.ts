import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import { parseThemeJson, serializeThemeJson, themeFileName, themeWithDefaults } from "./theme-io";

describe("parseThemeJson", () => {
  it("accepts a valid theme override", () => {
    const result = parseThemeJson(JSON.stringify({ primaryColor: "teal", defaultRadius: "md" }));
    expect(result).toEqual({ ok: true, theme: { primaryColor: "teal", defaultRadius: "md" } });
  });

  it("reports malformed JSON without throwing", () => {
    expect(parseThemeJson("{ nope")).toEqual({ ok: false, reason: "invalid-json" });
  });

  it("lists every schema problem with its path", () => {
    const result = parseThemeJson(JSON.stringify({ primaryShade: 12, unknownKey: true }));
    expect(result.ok).toBe(false);
    const issues = result.ok === false && "issues" in result ? result.issues : [];
    expect(issues.length).toBeGreaterThanOrEqual(1);
    expect(issues.join("\n")).toMatch(/primaryShade|unknownKey/);
  });
});

describe("serializeThemeJson", () => {
  it("writes pretty JSON that parses back to the same theme", () => {
    const theme = { primaryColor: "grape", spacing: { xs: "4px" } };
    const text = serializeThemeJson(theme);
    expect(text.endsWith("\n")).toBe(true);
    expect(parseThemeJson(text)).toEqual({ ok: true, theme });
  });

  it("writes an empty object for no theme", () => {
    expect(serializeThemeJson(null)).toBe("{}\n");
  });
});

describe("themeWithDefaults", () => {
  it("keeps the theme's values and fills everything else from Mantine's defaults", () => {
    const merged = themeWithDefaults({ primaryColor: "teal" });
    expect(merged.primaryColor).toBe("teal");
    expect(merged.fontSizes).toEqual(DEFAULT_THEME_SERIALIZABLE.fontSizes);
  });

  it("returns the defaults for a missing theme", () => {
    expect(themeWithDefaults(null).spacing).toEqual(DEFAULT_THEME_SERIALIZABLE.spacing);
  });
});

describe("themeFileName", () => {
  it("slugs the theme name and adds the extension", () => {
    expect(themeFileName("Océano Azul!", "json")).toBe("oceano-azul.theme.json");
    expect(themeFileName("  ", "css")).toBe("theme.theme.css");
  });
});
