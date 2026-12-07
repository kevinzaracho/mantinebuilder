import type { MantineThemeOverride, PageNode } from "@mantinebuilder/shared/schemas";
import { cornerShapeCss } from "./corner-shape";
import { NameAllocator, toPascalCase } from "./identifiers";
import { toLiteral } from "./literals";
import { generatePageCode } from "./page";
import { generateThemeCode, isValidCornerShape } from "./theme-code";
import type { GeneratedFile, ProjectFont, ProjectInput } from "./types";
import { GENERATED_VERSIONS, type GeneratedPackageName, versionOf } from "./versions";

/** Breakpoints Mantine documents, used when the theme does not override them. */
const DEFAULT_BREAKPOINTS: Readonly<Record<string, string>> = {
  xs: "36em",
  sm: "48em",
  md: "62em",
  lg: "75em",
  xl: "88em",
};

/** Names the generated App.tsx and main.tsx use, so page components never shadow them. */
const RESERVED_COMPONENT_NAMES = [
  "App",
  "SegmentedControl",
  "MantineProvider",
  "StrictMode",
  "createRoot",
  "theme",
];

interface FontIndex {
  readonly byId: ReadonlyMap<string, ProjectFont>;
  resolve(fontId: string): string | undefined;
}

/** CSS font-family value for a font, in the same shape the renderer uses: `'Family', category`. */
function cssFontFamily(font: ProjectFont): string {
  const family = font.family.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  return `'${family}', ${font.category?.trim() || "sans-serif"}`;
}

function createFontIndex(fonts: readonly ProjectFont[]): FontIndex {
  const byId = new Map<string, ProjectFont>();
  for (const font of fonts) {
    if (!byId.has(font.id)) byId.set(font.id, font);
  }
  return {
    byId,
    resolve: (fontId) => {
      const font = byId.get(fontId);
      return font === undefined ? undefined : cssFontFamily(font);
    },
  };
}

function googleFontsHref(font: ProjectFont): string {
  if (font.googleFontsUrl !== undefined && font.googleFontsUrl.startsWith("https://")) {
    return font.googleFontsUrl;
  }
  const family = encodeURIComponent(font.family).replace(/%20/g, "+");
  // Regular weight unless the caller names weights: css2 fails for weights a family lacks.
  const weights = [...new Set(font.weights ?? [])]
    .filter((weight) => Number.isInteger(weight) && weight >= 100 && weight <= 900)
    .sort((a, b) => a - b);
  const axis = weights.length > 0 ? `:wght@${weights.join(";")}` : "";
  return `https://fonts.googleapis.com/css2?family=${family}${axis}&display=swap`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isNodeLike(
  value: unknown,
): value is { type: string; props?: Record<string, unknown>; children?: PageNode[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { type?: unknown }).type === "string"
  );
}

/** Every `ff` font id used anywhere in a page, including inside slot props. */
function collectFontIds(nodes: readonly PageNode[], into: Set<string>): void {
  for (const node of nodes) {
    const props = node.props ?? {};
    if (typeof props.ff === "string" && props.ff !== "") into.add(props.ff);
    for (const value of Object.values(props)) {
      if (isNodeLike(value)) collectFontIds([value as PageNode], into);
    }
    if (node.children !== undefined) collectFontIds(node.children, into);
  }
}

function themeFontIds(theme: MantineThemeOverride): string[] {
  const source = theme as {
    fontFamily?: unknown;
    fontFamilyMonospace?: unknown;
    headings?: { fontFamily?: unknown };
  };
  return [source.fontFamily, source.fontFamilyMonospace, source.headings?.fontFamily].filter(
    (value): value is string => typeof value === "string" && value !== "",
  );
}

/** Replaces font ids in the theme's font families with CSS values, as the preview app does. */
function resolveThemeFonts(theme: MantineThemeOverride, fonts: FontIndex): MantineThemeOverride {
  const next = { ...(theme as Record<string, unknown>) };
  for (const key of ["fontFamily", "fontFamilyMonospace"] as const) {
    const value = next[key];
    if (typeof value === "string") {
      next[key] = fonts.resolve(value) ?? value;
    }
  }
  const headings = next.headings as { fontFamily?: unknown } | undefined;
  if (headings !== undefined && typeof headings.fontFamily === "string") {
    next.headings = {
      ...headings,
      fontFamily: fonts.resolve(headings.fontFamily) ?? headings.fontFamily,
    };
  }
  return next as MantineThemeOverride;
}

function breakpointVariables(theme: MantineThemeOverride): Record<string, string> {
  const overrides = ((theme as { breakpoints?: Record<string, unknown> }).breakpoints ??
    {}) as Record<string, unknown>;
  const variables: Record<string, string> = {};
  for (const key of Object.keys(DEFAULT_BREAKPOINTS)) {
    const override = overrides[key];
    const value =
      typeof override === "number"
        ? `${override}px`
        : typeof override === "string"
          ? override
          : undefined;
    variables[`mantine-breakpoint-${key}`] = value ?? DEFAULT_BREAKPOINTS[key] ?? "";
  }
  return variables;
}

function sortedRecord<T>(record: Record<string, T>): Record<string, T> {
  const sorted: Record<string, T> = {};
  for (const key of Object.keys(record).sort()) {
    sorted[key] = record[key] as T;
  }
  return sorted;
}

function pinned(names: readonly GeneratedPackageName[]): Record<string, string> {
  const versions: Record<string, string> = {};
  for (const name of names) versions[name] = versionOf(name);
  return versions;
}

function packageJson(slug: string, extraDependencies: Record<string, string>): string {
  const dependencies = sortedRecord({
    ...pinned(["@mantine/core", "@mantine/hooks", "react", "react-dom"]),
    ...extraDependencies,
  });
  const devDependencies = sortedRecord(
    pinned([
      "@types/react",
      "@types/react-dom",
      "@vitejs/plugin-react",
      "postcss",
      "postcss-preset-mantine",
      "postcss-simple-vars",
      "typescript",
      "vite",
    ]),
  );
  const manifest = {
    name: slug,
    version: "0.1.0",
    private: true,
    type: "module",
    scripts: {
      dev: "vite",
      build: "tsc --noEmit && vite build",
      preview: "vite preview",
    },
    dependencies,
    devDependencies,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug === "" ? "mantinebuilder-app" : slug;
}

function indexHtml(title: string, fontFamilies: readonly ProjectFont[]): string {
  const fontLinks =
    fontFamilies.length === 0
      ? []
      : [
          '    <link rel="preconnect" href="https://fonts.googleapis.com" />',
          '    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
          ...fontFamilies.map(
            (font) => `    <link href="${escapeHtml(googleFontsHref(font))}" rel="stylesheet" />`,
          ),
        ];
  return [
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `    <title>${escapeHtml(title)}</title>`,
    ...fontLinks,
    "  </head>",
    "  <body>",
    '    <div id="root"></div>',
    '    <script type="module" src="/src/main.tsx"></script>',
    "  </body>",
    "</html>",
    "",
  ].join("\n");
}

function mainSource(styleImports: readonly string[], hasCornerShape: boolean): string {
  const lines = ['import "@mantine/core/styles.css";'];
  for (const module of styleImports) lines.push(`import "${module}/styles.css";`);
  if (hasCornerShape) lines.push('import "./corner-shape.css";');
  lines.push(
    "",
    'import { MantineProvider } from "@mantine/core";',
    'import { StrictMode } from "react";',
    'import { createRoot } from "react-dom/client";',
    'import App from "./App";',
    'import { theme } from "./theme";',
    "",
    'createRoot(document.getElementById("root") as HTMLElement).render(',
    "  <StrictMode>",
    "    <MantineProvider theme={theme}>",
    "      <App />",
    "    </MantineProvider>",
    "  </StrictMode>,",
    ");",
    "",
  );
  return lines.join("\n");
}

interface PageEntry {
  name: string;
  componentName: string;
  path: string;
}

function appSource(pages: readonly PageEntry[]): string {
  if (pages.length === 0) {
    return ["export default function App() {", "  return null;", "}", ""].join("\n");
  }
  const pageImports = pages.map(
    (page) => `import { ${page.componentName} } from "./pages/${page.componentName}";`,
  );
  if (pages.length === 1) {
    const only = pages[0] as PageEntry;
    return [
      ...pageImports,
      "",
      "export default function App() {",
      `  return <${only.componentName} />;`,
      "}",
      "",
    ].join("\n");
  }
  const registry = pages.map(
    (page) =>
      `  { value: ${toLiteral(page.componentName)}, label: ${toLiteral(page.name)}, Page: ${page.componentName} },`,
  );
  return [
    'import { useState } from "react";',
    'import { SegmentedControl } from "@mantine/core";',
    ...pageImports,
    "",
    "const pages = [",
    ...registry,
    "];",
    "",
    "export default function App() {",
    "  const [current, setCurrent] = useState(pages[0].value);",
    "  const Page = pages.find((page) => page.value === current)?.Page ?? pages[0].Page;",
    "",
    "  return (",
    "    <>",
    "      <SegmentedControl",
    "        data={pages.map(({ value, label }) => ({ value, label }))}",
    "        value={current}",
    "        onChange={setCurrent}",
    "      />",
    "      <Page />",
    "    </>",
    "  );",
    "}",
    "",
  ].join("\n");
}

function postcssConfig(breakpoints: Record<string, string>): string {
  const variables = Object.entries(breakpoints)
    .map(([name, value]) => `        ${toLiteral(name)}: ${toLiteral(value)},`)
    .join("\n");
  return [
    "// Mantine reads breakpoints from CSS media queries, which cannot use variables.",
    "// postcss-simple-vars replaces these names at build time. Keep them equal to theme.breakpoints.",
    "module.exports = {",
    "  plugins: {",
    '    "postcss-preset-mantine": {},',
    '    "postcss-simple-vars": {',
    "      variables: {",
    variables,
    "      },",
    "    },",
    "  },",
    "};",
    "",
  ].join("\n");
}

const VITE_CONFIG = [
  'import { defineConfig } from "vite";',
  'import react from "@vitejs/plugin-react";',
  "",
  "export default defineConfig({",
  "  plugins: [react()],",
  "});",
  "",
].join("\n");

const TSCONFIG = `${JSON.stringify(
  {
    compilerOptions: {
      target: "ES2022",
      lib: ["ES2022", "DOM", "DOM.Iterable"],
      module: "ESNext",
      moduleResolution: "bundler",
      jsx: "react-jsx",
      strict: true,
      noEmit: true,
      isolatedModules: true,
      skipLibCheck: true,
      resolveJsonModule: true,
      types: ["vite/client"],
    },
    include: ["src"],
  },
  null,
  2,
)}\n`;

function readme(title: string, pageNames: readonly string[]): string {
  const pageList =
    pageNames.length === 0 ? "- (no pages)" : pageNames.map((name) => `- ${name}`).join("\n");
  return [
    `# ${title}`,
    "",
    "A Vite + React 19 + Mantine 9 app exported from Mantine Builder.",
    "",
    "## Run it",
    "",
    "```bash",
    "npm install",
    "npm run dev",
    "```",
    "",
    "- `npm run build` type-checks the project and builds it into `dist/`.",
    "- `src/pages/` has one component per page. Each page reproduces the canvas layout.",
    "- `src/theme.ts` holds the Mantine theme (`createTheme`).",
    "- `src/App.tsx` is a small page switcher for previewing pages. Replace it with your router.",
    "- `postcss.config.cjs` sets the breakpoint variables. Keep them equal to the theme breakpoints.",
    "",
    "## Pages",
    "",
    pageList,
    "",
  ].join("\n");
}

function generatePage(
  page: ProjectInput["pages"][number],
  taken: NameAllocator,
  fonts: FontIndex,
): { entry: PageEntry; file: GeneratedFile } {
  const requested = toPascalCase(page.name);
  for (let attempt = 1; ; attempt += 1) {
    const candidate = attempt === 1 ? requested : `${requested}${attempt}`;
    if (taken.has(candidate)) continue;
    const generated = generatePageCode(page.nodes, {
      componentName: candidate,
      language: "tsx",
      resolveFontFamily: fonts.resolve,
      includeHandlers: true,
      canvasBackground: page.settings?.canvas?.backgroundColor,
    });
    if (taken.has(generated.componentName)) continue;
    taken.reserve(generated.componentName);
    return {
      entry: { name: page.name, componentName: generated.componentName, path: generated.path },
      file: generated,
    };
  }
}

/**
 * Generates a complete Vite + React 19 + TypeScript + Mantine 9 project as a path → contents map.
 * Output is deterministic: keys are sorted and every version is pinned.
 */
export function generateProjectFiles(input: ProjectInput): Record<string, string> {
  const fonts = createFontIndex(input.fonts ?? []);
  const theme = resolveThemeFonts(input.theme, fonts);
  const files: Record<string, string> = {};
  const dependencies: Record<string, string> = {};
  const taken = new NameAllocator(RESERVED_COMPONENT_NAMES);
  const pageEntries: PageEntry[] = [];
  const usedFontIds = new Set<string>();

  for (const page of input.pages) {
    const { entry, file } = generatePage(page, taken, fonts);
    pageEntries.push(entry);
    files[file.path] = file.code;
    Object.assign(dependencies, file.dependencies);
    collectFontIds(page.nodes, usedFontIds);
  }
  for (const id of themeFontIds(input.theme)) usedFontIds.add(id);

  const themeFile = generateThemeCode(theme, { language: "ts" });
  files[themeFile.path] = themeFile.code;
  Object.assign(dependencies, themeFile.dependencies);

  const shape = (input.theme as { cornerShape?: unknown }).cornerShape;
  const hasCornerShape = isValidCornerShape(shape) && shape !== "round";
  if (hasCornerShape) {
    files["src/corner-shape.css"] = cornerShapeCss(shape);
  }

  const styleImports = Object.keys(dependencies)
    .filter(
      (name) =>
        name.startsWith("@mantine/") && name !== "@mantine/core" && name !== "@mantine/hooks",
    )
    .sort();

  const usedFonts = [...usedFontIds]
    .map((id) => fonts.byId.get(id))
    .filter((font): font is ProjectFont => font !== undefined)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const extraDependencies = pinned(
    Object.keys(dependencies).filter(
      (name): name is GeneratedPackageName => name in GENERATED_VERSIONS,
    ),
  );

  files["src/App.tsx"] = appSource(pageEntries);
  files["src/main.tsx"] = mainSource(styleImports, hasCornerShape);
  files["index.html"] = indexHtml(input.name, usedFonts);
  files["package.json"] = packageJson(slugify(input.name), extraDependencies);
  files["vite.config.ts"] = VITE_CONFIG;
  files["tsconfig.json"] = TSCONFIG;
  files["postcss.config.cjs"] = postcssConfig(breakpointVariables(theme));
  files["README.md"] = readme(
    input.name,
    input.pages.map((page) => page.name),
  );

  return sortedRecord(files);
}
