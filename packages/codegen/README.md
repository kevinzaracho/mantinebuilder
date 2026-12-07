# @mantinebuilder/codegen

Turns Mantine Builder pages and themes into code a developer can paste into a Mantine 9 app.
Pure functions only: no React, no DOM. Runs in browsers, Cloudflare Workers and Node.

## API

```ts
import {
  generatePageCode,      // PageNode[] -> src/pages/<Component>.tsx
  generateThemeCode,     // MantineThemeOverride -> src/theme.ts
  generateProjectFiles,  // theme + pages -> { "path": "contents" }
  zipProject,            // files -> zip bytes (fflate)
  normalizePageNodesForMantine9,
  GENERATED_VERSIONS,
} from "@mantinebuilder/codegen";

const page = generatePageCode(nodes, { componentName: "Landing page", canvasBackground: "#fff" });
// page.path -> "src/pages/LandingPage.tsx", page.dependencies -> { "@mantine/core": "9.7.4", ... }

const theme = generateThemeCode(themeJson, { language: "ts", exportName: "theme" });

const files = generateProjectFiles({ name: "Demo", theme: themeJson, pages, fonts });
const zip = zipProject(files); // same input always gives the same bytes
```

`generatePageCode` also takes `resolveFontFamily(fontId)` (ff ids to CSS families),
`includeHandlers` (default true) and `language: "tsx" | "jsx"`.

## Rules

- The page reproduces the renderer's non-editor output: hidden nodes are skipped; unknown
  types become the renderer's "Unknown Component" alert; compound children without their parent
  are skipped; ref-child components keep only their first child; required props are filled.
- Mantine 8 prop names are migrated first (Grid `gutter`→`gap`, Collapse `in`→`expanded`,
  Spoiler `initialState`→`defaultExpanded`, Text/Anchor `color`→`c`, Grid `overflow="hidden"` and
  Popover/Tooltip `positionDependencies` removed). The input is never mutated.
- Props are sorted by name and object keys are sorted (breakpoint objects keep breakpoint order),
  so the same data always prints the same. Lines break at 100 columns.
- Icons come from `@tabler/icons-react` with the renderer's TablerIcon defaults. Event names
  (`onClick: "handleSave"`) become `const handleSave = () => {};` stubs.
- Project pins are exact (`GENERATED_VERSIONS`). Google Fonts links are added only for fonts the
  project uses, requesting regular weight unless `weights` is given (Google rejects weights a
  family lacks). Corner shape goes to `src/corner-shape.css`. Breakpoints go to PostCSS variables.

## Tests

```bash
pnpm --filter @mantinebuilder/codegen exec vp test
pnpm --filter @mantinebuilder/codegen lint   # tsc --noEmit
```

- Unit tests cover escaping, identifiers, prop printing, line breaking, slots, icons, hidden
  nodes, handler stubs, Mantine 9 renames, theme ordering and project files.
- `mantine-parity.test.ts` fails when the tables drift from `packages/renderer` and
  `packages/shared`, or when an export is missing from `@mantine/core` 9.7.4.
- `fixtures.test.ts` snapshots every page template and theme template, parses all output with
  oxc-parser, and checks every imported name against the installed libraries.

## Known gaps

- Icon names are checked against the pattern `Icon…` only. Names that do not exist in Tabler
  fall back to `IconStar` in the renderer, but the generator cannot check the catalog at runtime.
- The generated project is not type-checked here (TypeScript 7 has no programmatic API).
- Components the renderer does not know print the renderer's alert; they are not dropped.
