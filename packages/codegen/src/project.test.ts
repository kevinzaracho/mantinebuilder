import { describe, expect, it } from "vite-plus/test";
import type { MantineThemeOverride } from "@mantinebuilder/shared/schemas";
import { generateProjectFiles } from "./project";
import { node, syntaxErrors } from "./test-utils";
import type { ProjectInput } from "./types";

const theme = (value: Record<string, unknown> = {}) => value as MantineThemeOverride;

const input = (overrides: Partial<ProjectInput> = {}): ProjectInput => ({
  name: "Demo",
  theme: theme(),
  pages: [{ name: "Home", nodes: [node("Title", { children: "Hello" })] }],
  ...overrides,
});

const packageManifest = (files: Record<string, string>) =>
  JSON.parse(files["package.json"] ?? "{}") as {
    name: string;
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    scripts: Record<string, string>;
  };

const pagePaths = (files: Record<string, string>) =>
  Object.keys(files)
    .filter((path) => path.startsWith("src/pages/"))
    .sort();

describe("generateProjectFiles: layout", () => {
  it("produces the Vite project files, with sorted keys", () => {
    const files = generateProjectFiles(input());
    expect(Object.keys(files)).toEqual([
      "README.md",
      "index.html",
      "package.json",
      "postcss.config.cjs",
      "src/App.tsx",
      "src/main.tsx",
      "src/pages/Home.tsx",
      "src/theme.ts",
      "tsconfig.json",
      "vite.config.ts",
    ]);
  });

  it("pins every dependency to an exact version (no ranges)", () => {
    const manifest = packageManifest(generateProjectFiles(input()));
    const versions = [
      ...Object.values(manifest.dependencies),
      ...Object.values(manifest.devDependencies),
    ];
    expect(versions.length).toBeGreaterThan(0);
    for (const version of versions) {
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it("uses Mantine 9, React 19, TypeScript 7 and Vite 8", () => {
    const manifest = packageManifest(generateProjectFiles(input()));
    expect(manifest.dependencies).toMatchObject({
      "@mantine/core": "9.7.4",
      "@mantine/hooks": "9.7.4",
      react: "19.3.1",
      "react-dom": "19.3.1",
    });
    expect(manifest.devDependencies).toMatchObject({ typescript: "7.0.2", vite: "8.3.5" });
    expect(manifest.scripts.dev).toBe("vite");
    expect(manifest.scripts.build).toBe("tsc --noEmit && vite build");
  });

  it("derives the package name from the project name", () => {
    expect(packageManifest(generateProjectFiles(input({ name: "Demo App!" }))).name).toBe(
      "demo-app",
    );
    expect(packageManifest(generateProjectFiles(input({ name: "Página" }))).name).toBe("pagina");
    expect(packageManifest(generateProjectFiles(input({ name: "✨✨" }))).name).toBe(
      "mantinebuilder-app",
    );
  });

  it("adds @tabler/icons-react only when a page uses icons", () => {
    expect(packageManifest(generateProjectFiles(input())).dependencies).not.toHaveProperty(
      "@tabler/icons-react",
    );
    const withIcon = input({
      pages: [{ name: "Home", nodes: [node("TablerIcon", { icon: "IconMail" })] }],
    });
    expect(packageManifest(generateProjectFiles(withIcon)).dependencies).toHaveProperty(
      "@tabler/icons-react",
      "3.50.0",
    );
  });

  it("writes a tsconfig for TypeScript 7 (no baseUrl, explicit types, bundler resolution)", () => {
    const tsconfig = JSON.parse(generateProjectFiles(input())["tsconfig.json"] ?? "{}") as {
      compilerOptions: Record<string, unknown>;
    };
    expect(tsconfig.compilerOptions).toMatchObject({
      moduleResolution: "bundler",
      types: ["vite/client"],
      jsx: "react-jsx",
    });
    expect(tsconfig.compilerOptions).not.toHaveProperty("baseUrl");
  });

  it("escapes the title in index.html", () => {
    const html = generateProjectFiles(input({ name: 'Shop "<script>"' }))["index.html"] ?? "";
    expect(html).toContain("<title>Shop &quot;&lt;script&gt;&quot;</title>");
  });

  it("lists pages in the README", () => {
    const readme = generateProjectFiles(input())["README.md"] ?? "";
    expect(readme).toContain("# Demo");
    expect(readme).toContain("- Home");
  });
});

describe("generateProjectFiles: pages and app shell", () => {
  it("renders a single page directly in App.tsx", () => {
    const app = generateProjectFiles(input())["src/App.tsx"] ?? "";
    expect(app).toContain('import { Home } from "./pages/Home";');
    expect(app).toContain("return <Home />;");
    expect(app).not.toContain("SegmentedControl");
  });

  it("returns null from App.tsx when there are no pages", () => {
    const app = generateProjectFiles(input({ pages: [] }))["src/App.tsx"] ?? "";
    expect(app).toContain("return null;");
  });

  it("adds a page switcher when there are several pages", () => {
    const files = generateProjectFiles(
      input({
        pages: [
          { name: "Landing", nodes: [] },
          { name: "Pricing page", nodes: [] },
        ],
      }),
    );
    const app = files["src/App.tsx"] ?? "";
    expect(app).toContain('import { SegmentedControl } from "@mantine/core";');
    expect(app).toContain('{ value: "Landing", label: "Landing", Page: Landing },');
    expect(app).toContain('{ value: "PricingPage", label: "Pricing page", Page: PricingPage },');
    expect(pagePaths(files)).toEqual(["src/pages/Landing.tsx", "src/pages/PricingPage.tsx"]);
  });

  it("keeps page component names unique and clear of App.tsx names", () => {
    const files = generateProjectFiles(
      input({
        pages: [
          { name: "Home", nodes: [] },
          { name: "home", nodes: [] },
          { name: "App", nodes: [] },
          { name: "Button", nodes: [] },
        ],
      }),
    );
    expect(pagePaths(files)).toEqual([
      "src/pages/App2.tsx",
      "src/pages/Button.tsx",
      "src/pages/Home.tsx",
      "src/pages/Home2.tsx",
    ]);
  });

  it("applies the canvas background of each page", () => {
    const files = generateProjectFiles(
      input({
        pages: [
          {
            name: "Home",
            nodes: [node("Title", { children: "x" })],
            settings: { canvas: { backgroundColor: "#f8f9fa" } },
          },
        ],
      }),
    );
    expect(files["src/pages/Home.tsx"]).toContain('<Box bg="#f8f9fa" mih="100vh">');
  });
});

describe("generateProjectFiles: fonts", () => {
  const fonts = [
    { id: "inter", family: "Inter" },
    { id: "adlam-display", family: "Adlam Display", category: "display" },
    { id: "unused", family: "Unused" },
  ];

  it("resolves ff ids in pages and theme font ids to CSS families", () => {
    const files = generateProjectFiles(
      input({
        fonts,
        theme: theme({ fontFamily: "inter", headings: { fontFamily: "adlam-display" } }),
        pages: [{ name: "Home", nodes: [node("Text", { children: "a", ff: "adlam-display" })] }],
      }),
    );
    expect(files["src/pages/Home.tsx"]).toContain("<Text ff=\"'Adlam Display', display\">a</Text>");
    expect(files["src/theme.ts"]).toContain("fontFamily: \"'Inter', sans-serif\",");
    expect(files["src/theme.ts"]).toContain(
      "headings: { fontFamily: \"'Adlam Display', display\" },",
    );
  });

  it("keeps font values it does not know", () => {
    const files = generateProjectFiles(
      input({ fonts, theme: theme({ fontFamily: "Georgia, serif" }) }),
    );
    expect(files["src/theme.ts"]).toContain('fontFamily: "Georgia, serif",');
  });

  it("links Google Fonts only for fonts the project uses, with HTML-escaped URLs", () => {
    const html =
      generateProjectFiles(
        input({
          fonts,
          theme: theme({ fontFamily: "inter" }),
          pages: [{ name: "Home", nodes: [node("Text", { children: "a", ff: "adlam-display" })] }],
        }),
      )["index.html"] ?? "";
    expect(html).toContain(
      'href="https://fonts.googleapis.com/css2?family=Adlam+Display&amp;display=swap"',
    );
    expect(html).toContain(
      'href="https://fonts.googleapis.com/css2?family=Inter&amp;display=swap"',
    );
    expect(html).not.toContain("Unused");
    expect(html).toContain(
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
    );
  });

  it("requests only the weights the caller names, sorted and de-duplicated", () => {
    const html =
      generateProjectFiles(
        input({
          fonts: [{ id: "inter", family: "Inter", weights: [700, 400, 700, 1000] }],
          theme: theme({ fontFamily: "inter" }),
        }),
      )["index.html"] ?? "";
    expect(html).toContain("family=Inter:wght@400;700&amp;display=swap");
    expect(html).not.toContain("1000");
  });

  it("prefers an https googleFontsUrl and escapes it in HTML", () => {
    const html =
      generateProjectFiles(
        input({
          fonts: [
            {
              id: "inter",
              family: "Inter",
              googleFontsUrl: "https://fonts.example.com/css2?family=Inter&display=swap",
            },
          ],
          theme: theme({ fontFamily: "inter" }),
        }),
      )["index.html"] ?? "";
    expect(html).toContain('href="https://fonts.example.com/css2?family=Inter&amp;display=swap"');
  });

  it("ignores non-https font URLs", () => {
    const html =
      generateProjectFiles(
        input({
          fonts: [{ id: "inter", family: "Inter", googleFontsUrl: "javascript:alert(1)" }],
          theme: theme({ fontFamily: "inter" }),
        }),
      )["index.html"] ?? "";
    expect(html).not.toContain("javascript:");
    expect(html).toContain(
      'href="https://fonts.googleapis.com/css2?family=Inter&amp;display=swap"',
    );
  });

  it("escapes quotes and backslashes inside a CSS font family", () => {
    const files = generateProjectFiles(
      input({ fonts: [{ id: "x", family: "O'Brien Sans" }], theme: theme({ fontFamily: "x" }) }),
    );
    // CSS value: 'O\'Brien Sans', sans-serif. As a JS string literal the backslash is doubled.
    expect(files["src/theme.ts"]).toContain("fontFamily: \"'O\\\\'Brien Sans', sans-serif\",");
  });
});

describe("generateProjectFiles: theme-driven files", () => {
  it("writes corner-shape.css and imports it when the theme sets a non-default shape", () => {
    const files = generateProjectFiles(input({ theme: theme({ cornerShape: "squircle" }) }));
    expect(files["src/corner-shape.css"]).toContain("corner-shape: squircle;");
    expect(files["src/corner-shape.css"]).toContain(".mantine-Button-root");
    expect(files["src/main.tsx"]).toContain('import "./corner-shape.css";');
    expect(files["src/theme.ts"]).toContain('export const cornerShape = "squircle";');
  });

  it("skips corner-shape.css for the default round shape or an invalid value", () => {
    expect(
      generateProjectFiles(input({ theme: theme({ cornerShape: "round" }) })),
    ).not.toHaveProperty("src/corner-shape.css");
    const invalid = generateProjectFiles(input({ theme: theme({ cornerShape: "wavy" }) }));
    expect(invalid).not.toHaveProperty("src/corner-shape.css");
    expect(invalid["src/main.tsx"]).not.toContain("corner-shape");
  });

  it("uses the theme breakpoints for the PostCSS variables", () => {
    const config =
      generateProjectFiles(input({ theme: theme({ breakpoints: { md: "64em", lg: 1000 } }) }))[
        "postcss.config.cjs"
      ] ?? "";
    expect(config).toContain('"mantine-breakpoint-md": "64em",');
    expect(config).toContain('"mantine-breakpoint-lg": "1000px",');
    expect(config).toContain('"mantine-breakpoint-xs": "36em",');
  });

  it("uses Mantine's documented breakpoints when the theme does not override them", () => {
    const config = generateProjectFiles(input())["postcss.config.cjs"] ?? "";
    expect(config).toContain('"mantine-breakpoint-xl": "88em",');
  });

  it("writes a theme that the app imports", () => {
    const files = generateProjectFiles(input({ theme: theme({ primaryColor: "brand" }) }));
    expect(files["src/theme.ts"]).toContain(
      'export const theme = createTheme({\n  primaryColor: "brand",\n});',
    );
    expect(files["src/main.tsx"]).toContain('import { theme } from "./theme";');
  });

  it("imports only the core Mantine styles when no other Mantine package is used", () => {
    const main = generateProjectFiles(input())["src/main.tsx"] ?? "";
    expect(main).toContain('import "@mantine/core/styles.css";');
    expect(main).not.toContain("@mantine/dates");
  });
});

describe("generateProjectFiles: determinism and validity", () => {
  it("returns identical files for identical input", () => {
    const project = input({
      fonts: [{ id: "inter", family: "Inter" }],
      theme: theme({ fontFamily: "inter" }),
    });
    expect(generateProjectFiles(project)).toEqual(generateProjectFiles(project));
  });

  it("is independent of the order of props inside the input", () => {
    const a = generateProjectFiles(
      input({
        pages: [
          {
            name: "Home",
            nodes: [node("Box", { mt: 1, p: 2, style: { color: "red", margin: 0 } })],
          },
        ],
      }),
    );
    const b = generateProjectFiles(
      input({
        pages: [
          {
            name: "Home",
            nodes: [node("Box", { style: { margin: 0, color: "red" }, p: 2, mt: 1 })],
          },
        ],
      }),
    );
    expect(a["src/pages/Home.tsx"]).toBe(b["src/pages/Home.tsx"]);
  });

  it("emits TypeScript, TSX and CJS that parse", () => {
    const files = generateProjectFiles(
      input({
        fonts: [{ id: "inter", family: "Inter" }],
        theme: theme({
          fontFamily: "inter",
          colors: { brand: Array.from({ length: 10 }, (_, index) => `#${index}${index}${index}`) },
        }),
        pages: [
          { name: "Home", nodes: [node("Button", { children: "Go", onClick: "go" })] },
          { name: "Other", nodes: [] },
        ],
      }),
    );
    for (const [path, code] of Object.entries(files)) {
      if (/\.(tsx?|cjs)$/.test(path)) {
        expect(syntaxErrors(path, code), path).toEqual([]);
      }
    }
  });
});
