import { describe, expect, it } from "vite-plus/test";
import { MantineThemeOverrideSchema } from "@shared/schemas";
import { themeTemplates } from "@mantinebuilder/templates";
import { listPresets, presetThemeData, PRESET_CATEGORIES } from "./theme-presets";

describe("theme presets", () => {
  it("gives every preset a full theme that passes the shared schema", () => {
    for (const template of themeTemplates) {
      const data = presetThemeData(template);
      const parsed = MantineThemeOverrideSchema.safeParse(data);
      expect({ id: template.id, valid: parsed.success }).toEqual({ id: template.id, valid: true });
      expect(data.colors).toBeDefined();
    }
  });

  it("filters by category", () => {
    for (const category of PRESET_CATEGORIES) {
      for (const template of listPresets(category)) {
        expect(template.category).toBe(category);
      }
    }
    expect(listPresets()).toHaveLength(themeTemplates.length);
  });

  it("applies the Mantine default preset as the defaults themselves", () => {
    const mantine = themeTemplates.find((template) => template.id === "mantine-default");
    expect(mantine).toBeDefined();
    expect(presetThemeData(mantine!).primaryColor).toBe("blue");
  });
});
