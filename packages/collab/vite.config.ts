import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Property tests and the convergence simulation run thousands of seeded cases; give them
    // room on busy machines and CI instead of the 5 s default.
    testTimeout: 60_000,
  },
});
