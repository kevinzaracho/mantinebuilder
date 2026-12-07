import type { KnipConfig } from "knip";

/**
 * Knip Configuration for Mantine Builder Monorepo
 *
 * This configuration enables dead code detection across the entire monorepo.
 *
 * Commands:
 *   pnpm run deadcode     - Run knip and show all findings
 *   pnpm run deadcode:ci  - Run knip in CI mode (fails if any issues found)
 */

const config: KnipConfig = {
  workspaces: {
    // ─────────────────────────────────────────────────────────────
    // ROOT WORKSPACE
    // ─────────────────────────────────────────────────────────────
    ".": {
      entry: ["scripts/*.ts"],
      project: ["scripts/**/*.ts"],
      ignoreDependencies: [
        // node-gyp: Required for native module compilation in npm workspaces
        "node-gyp",
      ],
    },

    // ─────────────────────────────────────────────────────────────
    // APPS
    // ─────────────────────────────────────────────────────────────

    "apps/client": {
      entry: ["src/main.tsx", "scripts/*.ts"],
      project: ["src/**/*.{ts,tsx}", "scripts/**/*.ts"],
      ignoreDependencies: [
        // @mantinebuilder/shared: Monorepo internal package - SHOULD be added to package.json
        "@mantinebuilder/shared",
      ],
    },

    "apps/server": {
      entry: [
        // The maintenance scripts, and the test stub that vite.config.ts aliases in for
        // `cloudflare:workers` (an alias, not an import). The Worker entry comes from wrangler.
        "scripts/*.ts",
        "scripts/*.mjs",
        "test/helpers/cloudflare-workers-stub.ts",
      ],
      project: ["**/*.{ts,mjs}", "!node_modules/**"],
      // Disable prisma config loading as it requires DATABASE_URL env var
      prisma: {
        config: [],
      },
      ignoreDependencies: [
        // @mantinebuilder/shared: Monorepo internal package - resolved via workspace references
        "@mantinebuilder/shared",
      ],
    },

    "apps/auth": {
      entry: ["src/main.tsx"],
      project: ["src/**/*.{ts,tsx}"],
    },

    "apps/admin": {
      entry: ["src/main.tsx"],
      project: ["src/**/*.{ts,tsx}"],
    },

    "apps/docs": {
      entry: ["src/theme/**/*.tsx", "docusaurus.config.ts", "sidebars.ts"],
      project: ["src/**/*.{ts,tsx}"],
      ignoreDependencies: [
        "@docusaurus/module-type-aliases",
        "@docusaurus/tsconfig",
        "@docusaurus/types",
      ],
    },

    "apps/landing": {
      entry: ["src/main.tsx"],
      project: ["src/**/*.{ts,tsx}"],
      ignoreDependencies: [
        // @mantinebuilder/shared: Monorepo internal package - SHOULD be added to package.json
        "@mantinebuilder/shared",
      ],
    },

    "apps/preview": {
      entry: ["src/main.tsx"],
      project: ["src/**/*.{ts,tsx}"],
    },

    // ─────────────────────────────────────────────────────────────
    // PACKAGES (Libraries)
    // ─────────────────────────────────────────────────────────────

    "packages/shared": {
      project: ["src/**/*.{ts,tsx}"],
      // Don't check entry exports as this is a public library
      includeEntryExports: false,
    },

    "packages/renderer": {
      project: ["src/**/*.{ts,tsx}"],
      includeEntryExports: false,
    },

    "packages/templates": {
      project: ["src/**/*.ts"],
      includeEntryExports: false,
    },

    "packages/fonts": {
      project: ["src/**/*.{ts,tsx}"],
      includeEntryExports: false,
    },

    "packages/examples": {
      project: ["src/**/*.{ts,tsx}"],
      includeEntryExports: false,
    },
  },

  // ─────────────────────────────────────────────────────────────
  // GLOBAL IGNORES
  // ─────────────────────────────────────────────────────────────

  ignore: [
    "**/node_modules/**",
    "**/dist/**",
    "**/certs/**",
    "**/*.d.ts",
    "**/generated/**",
    "tmp/**",
    "logs/**",
    "docs/**",
  ],

  ignoreDependencies: [
    // @types/*: Type-only dependencies are often not directly imported
    "@types/*",
    // glob: Used dynamically in scripts/bump-version.ts
    "glob",
    // dotenv: Used via import "dotenv/config" side-effect import
    "dotenv",
  ],

  // Exports used only within the same file are not considered unused
  ignoreExportsUsedInFile: true,
};

export default config;
