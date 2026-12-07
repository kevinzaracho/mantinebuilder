/**
 * Presets from `@mantinebuilder/templates`, turned into full theme data the store can hold.
 */

import { themeTemplates, type ThemeTemplate } from "@mantinebuilder/templates";
import type { MantineThemeOverride } from "@shared/schemas";
import { themeWithDefaults } from "./theme-io";

export type PresetCategory = ThemeTemplate["category"];

export const PRESET_CATEGORIES: readonly PresetCategory[] = [
  "default",
  "modern",
  "classic",
  "vibrant",
  "custom",
];

export function listPresets(category?: PresetCategory): ThemeTemplate[] {
  return category
    ? themeTemplates.filter((template) => template.category === category)
    : themeTemplates;
}

/** Full theme data for a preset. A preset without a theme (Mantine default) gives the defaults. */
export function presetThemeData(template: ThemeTemplate): MantineThemeOverride {
  return themeWithDefaults(template.theme as MantineThemeOverride | null);
}
