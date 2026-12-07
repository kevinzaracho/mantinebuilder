import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_THEME } from "@mantine/core";
import { DEFAULT_THEME_JSON } from "./theme-shared";

describe("default theme json", () => {
  it("matches the Mantine version this server is built against", () => {
    // If this fails after a Mantine bump, run `pnpm --filter @mantinebuilder/server run theme:default`.
    expect(DEFAULT_THEME_JSON).toEqual(JSON.parse(JSON.stringify(DEFAULT_THEME)));
  });

  it("has no functions and no undefined values, so it survives JSON storage", () => {
    expect(JSON.parse(JSON.stringify(DEFAULT_THEME_JSON))).toEqual(DEFAULT_THEME_JSON);
  });
});
