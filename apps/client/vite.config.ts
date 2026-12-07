import dotenv from "dotenv";
import mdx from "@mdx-js/rollup";
import react from "@vitejs/plugin-react";
import { viteBrandPlugin } from "@mantinebuilder/brand/vite";
import { defineConfig, Plugin, lazyPlugins } from "vite-plus";
import fs from "fs";
import path from "path";
import packageJson from "./package.json";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

// Plugin to generate version.json on build
function versionPlugin(): Plugin {
  return {
    name: "version-plugin",
    writeBundle() {
      const versionInfo = {
        version: packageJson.version,
        buildTime: Date.now(),
      };
      fs.writeFileSync(path.resolve(__dirname, "dist/version.json"), JSON.stringify(versionInfo));
    },
  };
}

// Vendor chunks, one group per entry. Vite 8 (Rolldown) takes manualChunks as a function.
const VENDOR_CHUNKS: Record<string, string[]> = {
  // Tabler icons are ~2MB
  "tabler-icons": ["@tabler/icons-react"],
  "mantine-core": ["@mantine/core", "@mantine/hooks"],
  "mantine-ext": [
    "@mantine/modals",
    "@mantine/notifications",
    "@mantine/dropzone",
    "@mantine/form",
    "@mantine/code-highlight",
  ],
  "react-query": ["@tanstack/react-query"],
  virtual: ["@tanstack/react-virtual"],
  // Monaco Editor is heavy and only used in specific views
  monaco: ["@monaco-editor/react"],
  i18n: ["i18next", "react-i18next", "i18next-http-backend", "i18next-browser-languagedetector"],
  // Animation library
  motion: ["motion", "framer-motion"],
};

function vendorChunk(id: string): string | undefined {
  if (!id.includes("/node_modules/")) return undefined;
  for (const [chunk, packages] of Object.entries(VENDOR_CHUNKS)) {
    if (packages.some((pkg) => id.includes(`/node_modules/${pkg}/`))) return chunk;
  }
  return undefined;
}

const DEV_HOST = process.env.VITE_DEV_HOST ?? process.env.DEV_HOST ?? "app.mantinebuilder.test";
const DEV_PORT = Number(process.env.VITE_DEV_PORT ?? process.env.DEV_PORT ?? 5200);
const DEV_CERT_PATH =
  process.env.VITE_DEV_HTTPS_CERT ??
  process.env.DEV_HTTPS_CERT ??
  "./certs/_wildcard.mantinebuilder.test.pem";
const DEV_KEY_PATH =
  process.env.VITE_DEV_HTTPS_KEY ??
  process.env.DEV_HTTPS_KEY ??
  "./certs/_wildcard.mantinebuilder.test-key.pem";

// Only load HTTPS config if cert files exist (dev environment)
const certsExist = fs.existsSync(DEV_CERT_PATH) && fs.existsSync(DEV_KEY_PATH);
const HTTPS_CONFIG = certsExist
  ? {
      cert: fs.readFileSync(DEV_CERT_PATH),
      key: fs.readFileSync(DEV_KEY_PATH),
    }
  : undefined;
const DEV_ORIGIN =
  process.env.VITE_DEV_ORIGIN ??
  process.env.DEV_ORIGIN ??
  `${HTTPS_CONFIG ? "https" : "http"}://${DEV_HOST}:${DEV_PORT}`;

// Dev API: the frontend calls /api/... same-origin and Vite forwards it to the local Worker.
const API_DEV_TARGET = process.env.VITE_API_DEV_TARGET ?? "http://127.0.0.1:8787";

// https://vite.dev/config/
export default defineConfig({
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", "dist"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: ["node_modules/", "src/test/", "src/generated/", "**/*.d.ts", "**/*.config.*"],
    },
    // Performance optimizations
    pool: "forks",
    isolate: true,
    css: {
      modules: {
        classNameStrategy: "non-scoped",
      },
    },
  },
  envDir: path.resolve(__dirname, "../.."),
  plugins: lazyPlugins(() => [mdx(), react(), versionPlugin(), viteBrandPlugin()]),
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __BUILD_TIME__: JSON.stringify(Date.now()),
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        canvas: path.resolve(__dirname, "canvas.html"),
      },
      output: {
        manualChunks: vendorChunk,
      },
    },
  },
  resolve: {
    dedupe: ["react", "react-dom"],
    // Resolve `paths` from tsconfig.json natively (replaces vite-tsconfig-paths).
    tsconfigPaths: true,
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@lib": path.resolve(__dirname, "src/lib"),
      "@hooks": path.resolve(__dirname, "src/hooks"),
      "@components": path.resolve(__dirname, "src/components"),
      "@features": path.resolve(__dirname, "src/features"),
      "@providers": path.resolve(__dirname, "src/providers"),
      "@shared": path.resolve(__dirname, "../../packages/shared/src"),
      "@renderer": path.resolve(__dirname, "../../packages/renderer/src"),
    },
  },
  server: {
    host: DEV_HOST,
    port: DEV_PORT,
    strictPort: true,
    origin: DEV_ORIGIN,
    https: HTTPS_CONFIG,
    proxy: {
      "/api": {
        target: API_DEV_TARGET,
        changeOrigin: false,
        ws: true,
      },
    },
  },
});
