import { describe, expect, it } from "vite-plus/test";
import { themeToCssVariables } from "./theme-css";
import { themeWithDefaults } from "./theme-io";

describe("themeToCssVariables", () => {
  const css = themeToCssVariables(
    themeWithDefaults({
      primaryColor: "teal",
      primaryShade: { light: 7, dark: 4 },
      colors: {
        teal: [
          "#e6fcf5",
          "#c3fae8",
          "#96f2d7",
          "#63e6be",
          "#38d9a9",
          "#20c997",
          "#12b886",
          "#0ca678",
          "#099268",
          "#087f5b",
        ],
      },
      fontFamily: "Inter, sans-serif",
      defaultRadius: "md",
      spacing: { xs: "4px", md: "16px" },
    }),
  );

  it("exports palette tokens with Mantine names", () => {
    expect(css).toContain("--mantine-color-teal-0: #e6fcf5;");
    expect(css).toContain("--mantine-color-teal-9: #087f5b;");
  });

  it("resolves the primary color for the light and dark schemes", () => {
    expect(css).toContain("--mantine-primary-color-filled: var(--mantine-color-teal-7);");
    expect(css).toContain("--mantine-primary-color-filled: var(--mantine-color-teal-4);");
  });

  it("puts the dark scheme under the Mantine scheme attribute", () => {
    expect(css).toContain(':root[data-mantine-color-scheme="dark"] {');
  });

  it("exports spacing, radius and font tokens", () => {
    expect(css).toContain("--mantine-spacing-xs: 4px;");
    expect(css).toMatch(/--mantine-radius-default: [^;]+;/);
    expect(css).toContain("--mantine-font-family: Inter, sans-serif;");
  });

  it("converts numeric sizes to rem", () => {
    const numeric = themeToCssVariables(themeWithDefaults({ spacing: { md: 16 } }));
    expect(numeric).toContain("--mantine-spacing-md: 1rem;");
  });

  it("is deterministic for the same input", () => {
    expect(themeToCssVariables(themeWithDefaults({ primaryColor: "teal" }))).toBe(
      themeToCssVariables(themeWithDefaults({ primaryColor: "teal" })),
    );
  });
});
