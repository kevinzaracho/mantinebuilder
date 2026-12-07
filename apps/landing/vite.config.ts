import dotenv from "dotenv";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import fs from "fs";
import path from "path";
import { viteBrandPlugin } from "@mantinebuilder/brand/vite";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const DEV_HOST = process.env.VITE_LANDING_DEV_HOST ?? "landing.mantinebuilder.test";
const DEV_PORT = Number(process.env.VITE_LANDING_DEV_PORT ?? 5400);
const DEV_CERT_PATH =
  process.env.VITE_LANDING_DEV_HTTPS_CERT ?? "./certs/_wildcard.mantinebuilder.test.pem";
const DEV_KEY_PATH =
  process.env.VITE_LANDING_DEV_HTTPS_KEY ?? "./certs/_wildcard.mantinebuilder.test-key.pem";

// Only load HTTPS config if cert files exist (dev environment)
const certsExist = fs.existsSync(DEV_CERT_PATH) && fs.existsSync(DEV_KEY_PATH);
const HTTPS_CONFIG = certsExist
  ? {
      cert: fs.readFileSync(DEV_CERT_PATH),
      key: fs.readFileSync(DEV_KEY_PATH),
    }
  : undefined;

const DEV_ORIGIN =
  process.env.VITE_LANDING_DEV_ORIGIN ??
  `${HTTPS_CONFIG ? "https" : "http"}://${DEV_HOST}:${DEV_PORT}`;

// Dev API: the frontend calls /api/... same-origin and Vite forwards it to the local Worker.
const API_DEV_TARGET = process.env.VITE_API_DEV_TARGET ?? "http://127.0.0.1:8787";

// https://vite.dev/config/
export default defineConfig({
  envDir: path.resolve(__dirname, "../.."),
  plugins: lazyPlugins(() => [react(), viteBrandPlugin()]),
  resolve: {
    dedupe: ["react", "react-dom"],
    tsconfigPaths: true,
    alias: {
      "@": path.resolve(__dirname, "src"),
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
