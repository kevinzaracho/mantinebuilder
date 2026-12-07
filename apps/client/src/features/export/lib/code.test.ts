import { describe, expect, it } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import {
  buildInstallCommand,
  buildPageCode,
  buildThemeCode,
  fileNameOf,
  normalizeCanvasBackground,
  resolveThemeFontFamilies,
  toCodegenSettings,
} from "./code";

const nodes: PageNode[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    type: "Button",
    props: { children: "Save", ff: "inter" },
  },
];

describe("buildPageCode", () => {
  it("generates a tsx component named after the page", () => {
    const page = buildPageCode({ name: "Landing page", nodes, language: "tsx" });
    expect(page.path).toBe("src/pages/LandingPage.tsx");
    expect(page.componentName).toBe("LandingPage");
    expect(page.code).toContain("<Button");
    expect(page.dependencies["@mantine/core"]).toBeTypeOf("string");
  });

  it("switches the file extension for jsx", () => {
    const page = buildPageCode({ name: "Landing page", nodes, language: "jsx" });
    expect(page.path).toBe("src/pages/LandingPage.jsx");
  });

  it("resolves font ids with the given resolver", () => {
    const page = buildPageCode({
      name: "Fonts",
      nodes,
      language: "tsx",
      resolveFontFamily: (id) => (id === "inter" ? "'Inter', sans-serif" : undefined),
    });
    expect(page.code).toContain("'Inter', sans-serif");
  });

  it("wraps the page in a background only when the canvas has a custom one", () => {
    const plain = buildPageCode({
      name: "Plain",
      nodes,
      language: "tsx",
      canvasBackground: "var(--mantine-color-body)",
    });
    const painted = buildPageCode({
      name: "Painted",
      nodes,
      language: "tsx",
      canvasBackground: "#ffeedd",
    });
    expect(plain.code).not.toContain("#ffeedd");
    expect(painted.code).toContain("#ffeedd");
  });
});

describe("canvas background", () => {
  it("drops empty and default values", () => {
    expect(normalizeCanvasBackground(undefined)).toBeUndefined();
    expect(normalizeCanvasBackground("  ")).toBeUndefined();
    expect(normalizeCanvasBackground("var(--mantine-color-body)")).toBeUndefined();
    expect(normalizeCanvasBackground(" #fff ")).toBe("#fff");
  });

  it("builds codegen settings only for custom backgrounds", () => {
    expect(toCodegenSettings(null)).toBeUndefined();
    expect(toCodegenSettings({ canvas: { backgroundColor: "red" } })).toEqual({
      canvas: { backgroundColor: "red" },
    });
  });
});

describe("theme code", () => {
  const theme = {
    primaryColor: "violet",
    fontFamily: "inter",
    headings: { fontFamily: "lora" },
  };
  const resolve = (id: string) => (id === "inter" ? "'Inter', sans-serif" : undefined);

  it("resolves font ids without mutating the theme", () => {
    const resolved = resolveThemeFontFamilies(theme, resolve) as typeof theme;
    expect(resolved.fontFamily).toBe("'Inter', sans-serif");
    expect(resolved.headings.fontFamily).toBe("lora");
    expect(theme.fontFamily).toBe("inter");
  });

  it("exports theme.ts or theme.js", () => {
    const ts = buildThemeCode({ theme, language: "tsx", resolveFontFamily: resolve });
    const js = buildThemeCode({ theme, language: "jsx" });
    expect(ts.path).toBe("src/theme.ts");
    expect(ts.code).toContain("createTheme(");
    expect(ts.code).toContain("'Inter', sans-serif");
    expect(js.path).toBe("src/theme.js");
  });
});

describe("buildInstallCommand", () => {
  it("lists packages sorted with exact versions", () => {
    expect(buildInstallCommand({ react: "19.3.1", "@mantine/core": "9.7.4" })).toBe(
      "pnpm add @mantine/core@9.7.4 react@19.3.1",
    );
  });

  it("returns null when there is nothing to install", () => {
    expect(buildInstallCommand({})).toBeNull();
  });
});

describe("fileNameOf", () => {
  it("keeps the last path segment", () => {
    expect(fileNameOf("src/pages/Home.tsx")).toBe("Home.tsx");
    expect(fileNameOf("theme.ts")).toBe("theme.ts");
  });
});
