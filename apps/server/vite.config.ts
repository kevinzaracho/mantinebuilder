import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SHARED_SRC = resolve(ROOT, "../../packages/shared/src");

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@shared\/(.*)$/, replacement: `${SHARED_SRC}/$1` },
      // `cloudflare:workers` exists only inside workerd. Node test runs get a stub base class.
      {
        find: /^cloudflare:workers$/,
        replacement: resolve(ROOT, "test/helpers/cloudflare-workers-stub.ts"),
      },
    ],
  },
  test: {
    environment: "node",
    include: [
      "src/**/*.test.ts",
      "test/**/*.test.ts",
      // Client-side key derivation lives in the shared package and is tested with the server.
      "../../packages/shared/src/auth/**/*.test.ts",
    ],
    // Integration tests spin up a local workerd through wrangler's getPlatformProxy.
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
