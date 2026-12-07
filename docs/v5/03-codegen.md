# Phase 1 · Code export engine (`@mantinebuilder/codegen`)

Read `docs/v5/README.md` first.

**You own:** the new package `packages/codegen/**` only. Read anything else, change nothing
else. The UI that uses this package comes in a later phase.

## Goal

Turn what users build in Mantine Builder into code a developer can paste into a real Mantine 9 app:

1. a theme → `theme.ts` with `createTheme({...})`;
2. a page (tree of `PageNode`) → a React component in TSX (or JSX);
3. a project (theme + pages) → a complete, runnable Vite + React 19 + Mantine 9 project, as a
   file map and as a zip.

The generated code must be idiomatic, typed, well formatted and **syntactically valid**.

## Inputs you must understand first

- `packages/shared/src/schemas/pages.ts` (`PageNode`, page settings) and
  `packages/shared/src/schemas/mantine-theme.ts` (theme shape).
- How props are encoded and rendered: `packages/renderer/src/page-renderer.tsx` (slot props,
  TablerIcon nodes, event handler strings, `ff` font ids, hidden nodes, preview props),
  `packages/renderer/src/required-props.ts`, `safe-wrappers.ts`, `mantine-components.ts`,
  `default-props.ts`, `fonts/`, `tabler-icons.ts`; the prop definitions in
  `apps/client/src/features/pages/mantine-props.ts`.
- Realistic fixtures: `packages/templates/src/*`, `apps/client/src/features/pages/templates/*`,
  `packages/examples/src/*`.

Note: a parallel workstream is migrating everything to Mantine 9 (`Grid gutter`→`gap`,
`Collapse in`→`expanded`, `Spoiler initialState`→`defaultExpanded`, Text/Anchor `color`→`c`).
Generate Mantine 9 code: apply those renames during generation too, so old saved data still
exports correctly.

## API (all pure functions, no React, no DOM; runs in browsers, Workers and Node)

```ts
export interface PageCodeOptions {
  componentName: string;                 // sanitized to a valid PascalCase identifier
  language?: "tsx" | "jsx";              // default "tsx"
  resolveFontFamily?: (fontId: string) => string | undefined; // ff ids → CSS font-family
  includeHandlers?: boolean;             // default true: stub handlers for event-name strings
}
export function generatePageCode(nodes: PageNode[], options: PageCodeOptions): GeneratedFile;

export interface ThemeCodeOptions { language?: "ts" | "js"; exportName?: string }
export function generateThemeCode(theme: MantineThemeOverride, options?: ThemeCodeOptions): GeneratedFile;

export interface ProjectInput {
  name: string;
  theme: MantineThemeOverride;
  pages: { name: string; nodes: PageNode[]; settings?: PageSettings }[];
  fonts?: { id: string; family: string; googleFontsUrl?: string }[];
}
export function generateProjectFiles(input: ProjectInput): Record<string, string>; // path → contents
export function zipProject(files: Record<string, string>): Uint8Array;            // fflate zipSync

export interface GeneratedFile { path: string; code: string; dependencies: Record<string, string> }
```

Rules:
- Imports: one sorted import per package; components from the right package (`@mantine/core`,
  `@mantine/dates`, `@mantine/charts`, … per `mantine-components.ts`); Tabler icons from
  `@tabler/icons-react`. `dependencies` lists the npm packages (and versions) the file needs.
- Props: omit `undefined`; `true` booleans as shorthand; strings as `"..."` (JSX-escaped) or
  `{"..."}` when needed; numbers/arrays/objects as `{...}` with stable key order; responsive
  objects (`{ base, sm, md, … }`) and style objects kept as objects. Drop editor-only data
  (`meta`, node ids, `data-node-id`, preview props). Skip nodes with `meta._hidden`.
- Slot props (`leftSection`, `rightSection`, `icon`, …) become inline JSX elements.
- `children` string props become JSX text (escape `{`, `}`, `<`, `>`; keep newlines sensible).
- Event handler name strings (`onClick: "handleSave"`) become stub functions declared at the top
  of the component (`const handleSave = () => {};`) when `includeHandlers`, otherwise omitted.
- `ff` font ids resolve through `resolveFontFamily`; unknown ids are kept as-is.
- Fill required props the renderer fills (`required-props.ts`) so the code doesn't crash.
- Formatting: 2 spaces, double quotes, semicolons; wrap JSX attributes one per line when a tag
  exceeds 100 columns; readable nesting. Deterministic output (same input → same string).
- Theme: `createTheme({...})` with keys in a stable, conventional order; color tuples typed with
  `MantineColorsTuple`; skip empty/undefined values; include `fontFamily`/`headings` strings.
- Project (Vite + React 19 + TypeScript + Mantine 9 latest versions — check with `npm view`):
  `package.json`, `index.html` (with Google Fonts `<link>`s for used fonts), `vite.config.ts`,
  `postcss.config.cjs` (`postcss-preset-mantine`, `postcss-simple-vars` breakpoints),
  `tsconfig.json` (TS 7 compatible), `src/main.tsx` (`MantineProvider` + theme +
  `@mantine/core/styles.css` and other used packages' styles), `src/theme.ts`,
  `src/pages/<Page>.tsx`, `src/App.tsx` (simple page switcher without extra router deps),
  `README.md` (how to run). Page canvas background from page settings applies to the page root.

## Tests (Vitest via `import { describe, it, expect } from "vite-plus/test"`)

- Unit tests for prop serialization, escaping, identifier sanitization, import collection,
  slot/icon handling, hidden nodes, handler stubs, v9 prop renames, theme ordering.
- Snapshot tests on the real templates/examples as fixtures (page + theme + full project).
- **Syntax validation:** parse every generated `.ts`/`.tsx` file with `oxc-parser`
  (devDependency) in tests and assert zero errors, for every fixture.
- Determinism test (generate twice, compare).

## Package setup

`package.json` (`@mantinebuilder/codegen`, private, `type: module`, exports `./src/index.ts` like
other internal packages, exact versions, deps: `fflate`; devDeps: `vite-plus`, `oxc-parser`,
and `@mantinebuilder/shared` as a workspace dependency), `tsconfig.json` compatible with TypeScript 7
(no `baseUrl`, `moduleResolution: "bundler"`, explicit `types`), `vite.config.ts`
(`import { defineConfig } from "vite-plus"`, node test environment), `README.md` with usage.

## Verification (paste real output in your report)

- `pnpm install` OK.
- `pnpm --filter @mantinebuilder/codegen exec vp test` → all pass (counts).
- Type check of the package passes.
- Include in your report one short generated page sample (≤ 30 lines) from a real template.
