# Phase 1 · Toolchain, dependencies and Mantine 9

Read `docs/v5/README.md` first.

**You own:** everything in the repo **except** `apps/server/**` and `packages/codegen/**`.
Exception inside `packages/shared`: do not edit `src/schemas/auth.ts`, `src/schemas/admin.ts`
or anything under `src/auth/` beyond mechanical import/format fixes (the backend workstream
changes those).

## Target versions (verify with `npm view <pkg> version` and use the latest)

- `vite-plus` 1.4.x (bundles Vite 8, Vitest 5, Oxlint, Oxfmt, Rolldown, tsdown, Vite Task)
- `typescript` 7.0.x (the Go compiler). It has **no programmatic API**.
- `react` / `react-dom` 19.3.x, `@types/react` 19.3.x
- `@mantine/*` 9.7.x (all packages, same version), `postcss-preset-mantine` latest
- `react-router` 8.x, `@tanstack/react-query` 5.x latest, `zod` 4.x latest, `zustand`, `immer`,
  `i18next` 26.x, `react-i18next` 17.x, `i18next-http-backend` 4.x, `@tabler/icons-react` latest,
  `motion` (replaces `framer-motion`; import from `motion/react`), `recharts` 3.x (admin),
  `@docusaurus/*` latest 3.x, `knip` 6.x, `dayjs`, `idb-keyval`, `fuzzysort`, `@monaco-editor/react`,
  `react-markdown`, `@tanstack/react-virtual`, `jsdom`, `@testing-library/*` latest.
- pnpm: latest (12.x). Update `packageManager` in the root `package.json`. pnpm 11/12 read most
  settings from `pnpm-workspace.yaml`, not `.npmrc`: move `save-exact`, overrides,
  `onlyBuiltDependencies` (or its replacement) etc. accordingly; check the pnpm docs/changelog.
- Every other dependency in every `package.json` outside `apps/server`: latest version. Use
  exact versions (no `^`/`~`), like the repo already does.

Use `npm view`, the package changelogs and migration guides (WebFetch) for every **major** bump
and apply the breaking changes. Do not guess APIs.

## Remove completely

- ESLint: every `eslint.config.js`, `eslint`, `@eslint/js`, `typescript-eslint`,
  `eslint-plugin-*`, `globals`, eslint entries in overrides and `.npmrc` hoist patterns.
- Prettier: configs, ignore files, dependency (except `apps/server/**`, which the backend
  workstream deletes).
- Turborepo: `turbo.json`, `turbo` dependency, `.turbo` in `.gitignore`.
- `@vitejs/plugin-react-swc` (use `@vitejs/plugin-react` latest; Vite 8 transforms with Oxc),
  `vite-tsconfig-paths` (Vite 8 resolves tsconfig `paths` natively — check `resolve.tsconfigPaths`
  in the Vite 8 docs), `mantine-form-zod-resolver` (Mantine 9 `schemaResolver`),
  `npm-check-updates`, `apps/client/package-lock.json`, `framer-motion`.
- Docker and nginx for every app except `apps/server`: `Dockerfile`, `nginx.conf`,
  `docker-compose.yml`, `.dockerignore`. Static apps deploy to Cloudflare (see below).

Do **not** install the global `vp` CLI with `curl | bash`. Use the local package:
`pnpm exec vp ...` (or `pnpm dlx --package=vite-plus@<version> vp migrate` once).

## Vite+ setup

1. Try `vp migrate --no-interactive --no-agent --no-editor` at the repo root first, read the diff,
   keep what is right, then finish by hand. Docs: https://viteplus.dev/guide/ ,
   /guide/migrate, /guide/monorepo, /guide/run, /guide/check, /guide/lint, /guide/fmt,
   /guide/test, /guide/commit-hooks, /config/ (and its sub-pages).
2. Root `vite.config.ts` (`import { defineConfig } from "vite-plus"`):
   - `lint`: Oxlint with plugins for react, react-hooks (rules-of-hooks, exhaustive-deps),
     typescript, jsx-a11y, import, unicorn (sensible subset), vitest. `options.typeAware: true`
     and `options.typeCheck: true` so `vp check` also type-checks. Fix the code until it passes;
     do not silence whole rule categories to get green.
   - `fmt`: double quotes, semicolons, 2-space indent, `printWidth: 100`, trailing commas `all`.
   - `staged`: `{ "*": "vp check --fix" }` and wire git hooks with Vite+ (replace
     `scripts/hooks/pre-commit` and the `prepare` script).
   - `test.projects` (or the Vite+ equivalent) so `pnpm exec vp test` at the root runs every
     package's tests.
3. Each app's `vite.config.ts` imports `defineConfig` from `vite-plus`, uses
   `@vitejs/plugin-react`, keeps its existing behavior (brand plugin, version plugin, mdx, https
   dev certs, hosts/ports), and adds a **dev proxy**: `server.proxy["/api"] =
   { target: "http://127.0.0.1:8787", changeOrigin: false, ws: true }`. In development the
   frontends call the API same-origin (`VITE_API_URL` empty → relative `/api/...`); make sure
   every place that builds API URLs handles an empty `VITE_API_URL`.
4. `apps/client/vitest.config.ts` merges into `apps/client/vite.config.ts` `test` block. Test
   files import from `vite-plus/test`.
5. Root `package.json` scripts: `dev` (all apps in parallel via `vp run`), `build`
   (`vp run -r build`), `check` (`vp check`), `fix` (`vp check --fix`), `test` (`vp test`),
   `deadcode` (knip). Per-app scripts: `dev`/`build`/`preview` via `vp`. Internal source-only
   packages (`packages/*`) do not need a build step: remove their `tsc --build` scripts unless
   something really consumes the output.

## TypeScript 7

Update every `tsconfig*.json` (root, apps, packages; **not** `apps/server`):
- remove `baseUrl` (keep `paths`, written relative to the tsconfig file);
- `moduleResolution: "bundler"` everywhere (no `node`/`node10`);
- `types` must be explicit (TS 7 defaults to `[]`): e.g. `["vite/client"]`, test types where needed;
- no `esModuleInterop: false`, no `target: es5`, no `downlevelIteration`, no `outFile`.
Tools that need the TypeScript JS API (if any, e.g. docusaurus or knip) may use the
`@typescript/typescript6` compatibility package; document where.

## Mantine 8 → 9 (all apps and packages you own)

Official guide: https://mantine.dev/guides/8x-to-9x/ . Checklist:
1. React 19.2+ (we use 19.3).
2. `<Text color>` / `<Anchor color>` → `c`.
3. Light variant colors are now solid; **adopt the v9 look** (do not add `v8CssVariablesResolver`).
4. `TypographyStylesProvider` → `Typography`.
5. Remove `positionDependencies` on Popover/Tooltip.
6. `Collapse in` → `expanded`.
7. `Spoiler initialState` → `defaultExpanded`.
8. `Grid gutter` → `gap` (new `rowGap`/`columnGap`); remove `overflow="hidden"` on Grid.
9. Default radius is now `md` (keep v9 default; the theme editor must show `md` as the default).
10. Notifications `pauseResetOnHover` default changed (accept the new default).
11. `useForm` generics: second generic is the transformed values type.
12. `zodResolver` gone: `validate: schemaResolver(schema, { sync: true })` from `@mantine/form`.
13. `useFullscreen` → `useFullscreenDocument` / `useFullscreenElement`.
14. `useMouse` (document coords) → `useMousePosition`.
15. `useMutationObserver` 3rd arg → `useMutationObserverTarget`.
16. `useLocalStorage`/`useSessionStorage` return `undefined` without `defaultValue`.
17. `useHeadroom` returns `{ pinned, scrollProgress }`.
18. Hook type renames: `UseScrollSpyReturnType`→`UseScrollSpyReturnValue`,
    `StateHistory`→`UseStateHistoryValue`, `OS`→`UseOSReturnValue`.
19. `@mantine/charts` needs `recharts` 3.
Also read the 9.x changelogs (https://mantine.dev/changelog/9-0-0/ and later) for anything else.

**The product edits Mantine props as data**, so also update the page builder definitions
(`apps/client/src/features/pages/mantine-props.ts`, `default-props.ts`, `mantine-components.ts`,
`packages/renderer/src/*`, templates in `packages/templates` and
`apps/client/src/features/pages/templates`, examples in `packages/examples`): rename `gutter`→`gap`
(add `rowGap`, `columnGap`), `in`→`expanded`, `initialState`→`defaultExpanded`, drop `color` on
Text/Anchor in favor of `c`, etc.

Saved user data uses the old prop names. Add a pure, tested migration in
`packages/shared/src/migrations/page-nodes-v9.ts`:
`migratePageNodesToV9(nodes: PageNode[]): PageNode[]` (recursive, also inside slot props,
idempotent, never mutates input) and apply it wherever page nodes are loaded (client remote +
local IndexedDB pages, renderer, preview app, templates). Add
`packages/shared/src/migrations/theme-v9.ts` if any theme JSON field changed.

## Static app deploys (Cloudflare)

For `apps/client`, `apps/auth`, `apps/admin`, `apps/landing`, `apps/preview`, `apps/docs` add a
`wrangler.jsonc` that deploys the build output as Workers static assets
(`"assets": { "directory": "./dist", "not_found_handling": "single-page-application" }`;
`apps/docs` uses Docusaurus' `build` dir and `"404-page"`), a `deploy` script
(`wrangler deploy`), and keep `favicon` short-cache behavior with a `_headers` file in `public/`
if the old nginx config set cache headers. `wrangler` as a root devDependency (latest).

## Docs to update

`README.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/development.md`, `.github/**`
instructions that mention ESLint, Prettier, Turbo, Docker or nginx: point them to Vite+ and
Cloudflare. Leave `docs/deployment.md` for the backend workstream.

## Verification (paste real output in your report)

- `pnpm install` clean.
- `pnpm exec vp check` → 0 errors (lint, format, types) for everything you own.
- `pnpm exec vp test` → all tests pass (add tests for `migratePageNodesToV9`).
- `pnpm exec vp run -r build` → every app you own builds (server may be excluded with a filter).
- Start the client dev server (`pnpm exec vp -C apps/client dev` or the script), `curl -k` its
  URL and confirm HTML is served; stop it afterwards.
- `git grep -n -i "eslint\|prettier\|turbo"` outside `apps/server` returns nothing meaningful.

Format only the paths you own (`vp fmt <paths>`); do not reformat `apps/server`.
