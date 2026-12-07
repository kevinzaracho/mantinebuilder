import { describe, it, expect } from "vite-plus/test";
import { MantineThemeOverrideSchema } from "./mantine-theme";
import { DEFAULT_THEME_SERIALIZABLE } from "../constants/mantine";

describe("MantineThemeOverrideSchema", () => {
  it("accepts the serialized Mantine default theme that new themes start from", () => {
    const result = MantineThemeOverrideSchema.safeParse(DEFAULT_THEME_SERIALIZABLE);

    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("accepts a fontWeights token map", () => {
    const result = MantineThemeOverrideSchema.safeParse({
      fontWeights: { regular: "400", medium: "600", bold: 700 },
    });

    expect(result.success).toBe(true);
  });

  it("still rejects unknown keys", () => {
    const result = MantineThemeOverrideSchema.safeParse({ notAThemeKey: true });

    expect(result.success).toBe(false);
  });
});
