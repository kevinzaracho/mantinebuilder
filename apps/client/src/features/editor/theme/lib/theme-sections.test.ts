import { describe, expect, it } from "vite-plus/test";
import { MantineThemeOverrideSchema } from "@shared/schemas";
import { MANTINE_DEFAULTS } from "./theme-io";
import {
  matchThemeControls,
  normalizeSearchText,
  resetPatchForSection,
  sectionDiffers,
  sectionForKey,
  THEME_CONTROLS,
  THEME_SECTION_KEYS,
  THEME_SECTIONS,
} from "./theme-sections";

describe("theme sections", () => {
  it("assigns every theme key of the schema to exactly one section", () => {
    const schemaKeys = Object.keys(MantineThemeOverrideSchema.shape);
    const assigned = THEME_SECTIONS.flatMap((section) => THEME_SECTION_KEYS[section]);
    expect([...assigned].sort()).toEqual([...schemaKeys].sort());
    expect(new Set(assigned).size).toBe(assigned.length);
  });

  it("maps keys to their section and falls back to other", () => {
    expect(sectionForKey("fontFamily")).toBe("typography");
    expect(sectionForKey("breakpoints")).toBe("breakpoints");
    expect(sectionForKey("somethingNew")).toBe("other");
  });

  it("gives every control a known section", () => {
    for (const control of THEME_CONTROLS) {
      expect(THEME_SECTIONS).toContain(control.section);
    }
  });
});

describe("matchThemeControls", () => {
  const entries = THEME_CONTROLS.map((control) => ({
    id: control.id,
    texts: [control.id, control.section, ...control.keywords],
  }));

  it("matches everything for an empty query", () => {
    expect(matchThemeControls("  ", entries).size).toBe(THEME_CONTROLS.length);
  });

  it("requires every word of the query", () => {
    const ids = matchThemeControls("headings weight", entries);
    expect([...ids]).toEqual(["headings-weight"]);
  });

  it("finds controls in Spanish and ignores accents and case", () => {
    expect(matchThemeControls("TIPOGRAFÍA", entries).has("font-family")).toBe(true);
    expect(matchThemeControls("sombra", entries)).toEqual(new Set(["shadows"]));
  });

  it("returns nothing when no control matches", () => {
    expect(matchThemeControls("zzz-no-match", entries).size).toBe(0);
  });
});

describe("normalizeSearchText", () => {
  it("drops accents and lowercases", () => {
    expect(normalizeSearchText("  Espaciado Ñandú ")).toBe("espaciado nandu");
  });
});

describe("resetPatchForSection and sectionDiffers", () => {
  it("builds a patch that restores the section defaults", () => {
    const patch = resetPatchForSection("shadows", MANTINE_DEFAULTS);
    expect(patch).toEqual({ shadows: MANTINE_DEFAULTS.shadows });
  });

  it("sets keys without a default to undefined so they are removed", () => {
    const patch = resetPatchForSection("spacing-radius", MANTINE_DEFAULTS);
    expect(patch).toHaveProperty("cornerShape", undefined);
  });

  it("reports whether a section differs from the defaults", () => {
    const changed = { ...MANTINE_DEFAULTS, primaryColor: "teal" };
    expect(sectionDiffers("colors", changed, MANTINE_DEFAULTS)).toBe(true);
    expect(sectionDiffers("shadows", changed, MANTINE_DEFAULTS)).toBe(false);
    expect(sectionDiffers("colors", null, MANTINE_DEFAULTS)).toBe(false);
  });
});
