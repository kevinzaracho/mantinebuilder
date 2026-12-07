import { defineConfig } from "vite-plus";

// Monorepo-wide Vite+ settings: `vp check` (format + lint + types), `vp test`,
// and the pre-commit hook (`.vite-hooks/pre-commit` runs `vp staged`).
export default defineConfig({
  fmt: {
    ignorePatterns: [
      ".claude/**",
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/certs/**",
      "**/.docusaurus/**",
      "apps/client/src/generated/**",
      // Prose is not reformatted: docs are written by hand.
      "**/*.md",
      "**/*.mdx",
      "pnpm-lock.yaml",
      // Generated: drizzle-kit writes the migration SQL and snapshots, wrangler types writes the
      // Worker typings. wrangler.jsonc keeps wrangler's own style (no trailing commas).
      "apps/server/migrations/**",
      "apps/server/wrangler.jsonc",
      "**/worker-configuration.d.ts",
    ],
    singleQuote: false,
    semi: true,
    tabWidth: 2,
    printWidth: 100,
    trailingComma: "all",
  },
  lint: {
    ignorePatterns: [
      ".claude/**",
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/certs/**",
      "**/.docusaurus/**",
      "apps/client/src/generated/**",
    ],
    plugins: ["typescript", "react", "jsx-a11y", "import", "unicorn", "vitest"],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
  },
  staged: {
    "*": "vp check --fix",
  },
  test: {
    // `vp test` at the root runs every package. A package with its own vite.config.ts runs with
    // that config (its aliases, environment and timeouts). Packages without one share a plain
    // Node project. Shared auth tests run under the server project, which has the same code path.
    projects: [
      "apps/client/vite.config.ts",
      "apps/server/vite.config.ts",
      "packages/ai/vite.config.ts",
      "packages/codegen/vite.config.ts",
      "packages/collab/vite.config.ts",
      "apps/auth/vite.config.ts",
      "apps/admin/vite.config.ts",
      "apps/landing/vite.config.ts",
      {
        test: {
          name: "packages",
          include: ["packages/*/src/**/*.test.ts"],
          exclude: [
            "packages/ai/**",
            "packages/codegen/**",
            "packages/collab/**",
            "packages/shared/src/auth/**",
          ],
          environment: "node",
        },
      },
    ],
  },
});
