import { describe, expect, it } from "vite-plus/test";
import type { MantineThemeOverride } from "@mantinebuilder/shared/schemas";
import { generateThemeCode, isValidCornerShape, pruneValue } from "./theme-code";
import { syntaxErrors } from "./test-utils";

const theme = (value: Record<string, unknown>) => value as MantineThemeOverride;

const tenShades = (base: string) => Array.from({ length: 10 }, (_, index) => `${base}${index}`);

describe("generateThemeCode", () => {
  it("writes an empty createTheme for an empty theme", () => {
    const file = generateThemeCode(theme({}));
    expect(file.path).toBe("src/theme.ts");
    expect(file.code).toBe(
      'import { createTheme } from "@mantine/core";\n\nexport const theme = createTheme({});\n',
    );
    expect(file.dependencies).toEqual({ "@mantine/core": "9.7.4" });
  });

  it("orders top-level keys by the stable Mantine order, not by input order", () => {
    const code = generateThemeCode(
      theme({ defaultRadius: "md", primaryColor: "brand", cursorType: "pointer", white: "#fff" }),
    ).code;
    const keys = code
      .split("\n")
      .filter((line) => /^ {2}\w+: /.test(line))
      .map((line) => line.trim().split(":")[0]);
    expect(keys).toEqual(["primaryColor", "white", "cursorType", "defaultRadius"]);
  });

  it("types 10-shade color tuples with MantineColorsTuple and names them", () => {
    const code = generateThemeCode(
      theme({ colors: { brand: tenShades("#"), "my-blue": tenShades("#") } }),
    ).code;
    expect(code).toContain('import { createTheme, type MantineColorsTuple } from "@mantine/core";');
    expect(code).toContain('const brandColors: MantineColorsTuple = [\n  "#0",');
    expect(code).toContain("const myBlueColors: MantineColorsTuple = [");
    expect(code).toContain('  colors: { brand: brandColors, "my-blue": myBlueColors },');
  });

  it("casts color tuples that do not have exactly 10 shades", () => {
    const code = generateThemeCode(theme({ colors: { short: ["#1", "#2"] } })).code;
    expect(code).toContain('const shortColors = ["#1", "#2"] as MantineColorsTuple;');
  });

  it("skips empty values and empty containers", () => {
    const code = generateThemeCode(
      theme({
        fontFamily: "",
        headings: { fontFamily: undefined, sizes: {} },
        primaryColor: "brand",
        shadows: {},
      }),
    ).code;
    expect(code).not.toContain("fontFamily");
    expect(code).not.toContain("headings");
    expect(code).not.toContain("shadows");
    expect(code).toContain('  primaryColor: "brand",');
  });

  it("prints nested token maps in breakpoint order", () => {
    const code = generateThemeCode(theme({ spacing: { xl: "40px", xs: "8px", md: "20px" } })).code;
    expect(code).toContain('  spacing: { xs: "8px", md: "20px", xl: "40px" },');
  });

  it("prints nested objects with sorted keys and multi-line when long", () => {
    const code = generateThemeCode(
      theme({
        headings: {
          fontFamily: "'A very long font family name that is not short', sans-serif",
          sizes: { h1: { fontSize: "2rem", lineHeight: "1.2" } },
        },
      }),
    ).code;
    expect(code).toContain("  headings: {\n    fontFamily:");
    expect(code).toContain('    sizes: { h1: { fontSize: "2rem", lineHeight: "1.2" } },');
  });

  it("exports cornerShape as a constant, because Mantine has no such key", () => {
    const code = generateThemeCode(theme({ cornerShape: "squircle", primaryColor: "brand" })).code;
    expect(code).not.toMatch(/createTheme\(\{[^}]*cornerShape/s);
    expect(code.endsWith('export const cornerShape = "squircle";\n')).toBe(true);
  });

  it("ignores cornerShape values the schema would reject", () => {
    expect(generateThemeCode(theme({ cornerShape: "wavy" })).code).not.toContain("cornerShape");
  });

  it("emits plain JavaScript without types for language js", () => {
    const code = generateThemeCode(theme({ colors: { brand: tenShades("#") } }), {
      language: "js",
    });
    expect(code.path).toBe("src/theme.js");
    expect(code.code).toContain('import { createTheme } from "@mantine/core";');
    expect(code.code).toContain("const brandColors = [");
    expect(code.code).not.toContain("MantineColorsTuple");
    expect(syntaxErrors(code.path, code.code)).toEqual([]);
  });

  it("uses a custom export name and falls back when it is not an identifier", () => {
    expect(generateThemeCode(theme({}), { exportName: "appTheme" }).code).toContain(
      "export const appTheme = createTheme({});",
    );
    expect(generateThemeCode(theme({}), { exportName: "my theme" }).code).toContain(
      "export const myTheme = createTheme({});",
    );
  });

  it("does not let a color name collide with the export name", () => {
    const code = generateThemeCode(theme({ colors: { theme: tenShades("#") } })).code;
    expect(code).toContain("const themeColors: MantineColorsTuple");
    expect(code).toContain("export const theme = createTheme({");
  });

  it("produces syntactically valid TypeScript", () => {
    const code = generateThemeCode(
      theme({
        colors: { brand: tenShades("#"), dark: tenShades("#") },
        primaryColor: "brand",
        primaryShade: { light: 6, dark: 7 },
        headings: { fontWeight: "700", sizes: { h1: { fontSize: 36 } } },
        breakpoints: { xs: "36em", sm: "48em" },
        defaultGradient: { from: "brand", to: "dark", deg: 45 },
        cornerShape: "superellipse(1.5)",
      }),
    ).code;
    expect(syntaxErrors("src/theme.ts", code)).toEqual([]);
  });
});

describe("pruneValue", () => {
  it("removes blanks recursively and keeps the rest", () => {
    expect(pruneValue({ a: "", b: { c: undefined, d: [] }, e: 0, f: false })).toEqual({
      e: 0,
      f: false,
    });
    expect(pruneValue([])).toBeUndefined();
    expect(pruneValue(null)).toBeUndefined();
  });
});

describe("isValidCornerShape", () => {
  it.each([
    ["round", true],
    ["squircle", true],
    ["superellipse(1.5)", true],
    ["superellipse(-2)", true],
    ["wavy", false],
    ["superellipse(a)", false],
    [undefined, false],
  ])("%s -> %s", (value, expected) => {
    expect(isValidCornerShape(value)).toBe(expected);
  });
});
