import dotenv from "dotenv";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import fs from "fs";
import path from "path";
import { viteBrandPlugin } from "@mantinebuilder/brand/vite";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

// Vendor chunks, one group per entry. Vite 8 (Rolldown) takes manualChunks as a function.
const VENDOR_CHUNKS: Record<string, string[]> = {
  "tabler-icons": ["@tabler/icons-react"],
  "mantine-core": ["@mantine/core", "@mantine/hooks"],
  "mantine-ext": ["@mantine/notifications", "@mantine/charts"],
  "react-query": ["@tanstack/react-query"],
  recharts: ["recharts"],
};

function vendorChunk(id: string): string | undefined {
  if (!id.includes("/node_modules/")) return undefined;
  for (const [chunk, packages] of Object.entries(VENDOR_CHUNKS)) {
    if (packages.some((pkg) => id.includes(`/node_modules/${pkg}/`))) return chunk;
  }
  return undefined;
}

const DEV_HOST = process.env.VITE_ADMIN_DEV_HOST ?? "admin.mantinebuilder.test";
const DEV_PORT = Number(process.env.VITE_ADMIN_DEV_PORT ?? 5600);
const DEV_CERT_PATH =
  process.env.VITE_ADMIN_DEV_HTTPS_CERT ?? "./certs/_wildcard.mantinebuilder.test.pem";
const DEV_KEY_PATH =
  process.env.VITE_ADMIN_DEV_HTTPS_KEY ?? "./certs/_wildcard.mantinebuilder.test-key.pem";

const certsExist = fs.existsSync(DEV_CERT_PATH) && fs.existsSync(DEV_KEY_PATH);
const HTTPS_CONFIG = certsExist
  ? {
      cert: fs.readFileSync(DEV_CERT_PATH),
      key: fs.readFileSync(DEV_KEY_PATH),
    }
  : undefined;

const DEV_ORIGIN =
  process.env.VITE_ADMIN_DEV_ORIGIN ??
  `${HTTPS_CONFIG ? "https" : "http"}://${DEV_HOST}:${DEV_PORT}`;

// Dev API: the frontend calls /api/... same-origin and Vite forwards it to the local Worker.
const API_DEV_TARGET = process.env.VITE_API_DEV_TARGET ?? "http://127.0.0.1:8787";

export default defineConfig({
  test: {
    // Component tests render the real screens with a mocked API module (see src/test).
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", "dist"],
    // Keep the call history of mocks between tests unless a test resets it.
    clearMocks: false,
  },
  envDir: path.resolve(__dirname, "../.."),
  plugins: lazyPlugins(() => [react(), viteBrandPlugin()]),
  build: {
    rollupOptions: {
      output: {
        manualChunks: vendorChunk,
      },
    },
  },
  resolve: {
    dedupe: ["react", "react-dom"],
    tsconfigPaths: true,
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@lib": path.resolve(__dirname, "src/lib"),
      "@components": path.resolve(__dirname, "src/components"),
      "@features": path.resolve(__dirname, "src/features"),
      "@providers": path.resolve(__dirname, "src/providers"),
      "@shared": path.resolve(__dirname, "../../packages/shared/src"),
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
