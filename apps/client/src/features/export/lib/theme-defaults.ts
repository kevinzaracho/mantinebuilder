/**
 * Themes are created from Mantine's full default theme, so a saved theme repeats every default
 * (all 14 color palettes, spacing, shadows...). Exporting that would bury the few values the
 * user chose. `createTheme` merges onto Mantine's defaults anyway, so values equal to the
 * default can be left out without changing the result.
 */

import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import type { MantineThemeOverride } from "@shared/schemas";

type JsonObject = Record<string, unknown>;

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => isEqual(item, b[index]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => isEqual(a[key], b[key]));
  }
  return false;
}

/** The part of `value` that differs from `base`, or undefined when there is no difference. */
function differenceFrom(value: unknown, base: unknown): unknown {
  if (isEqual(value, base)) return undefined;
  if (isPlainObject(value) && isPlainObject(base)) {
    const kept: JsonObject = {};
    for (const [key, item] of Object.entries(value)) {
      const difference = differenceFrom(item, base[key]);
      if (difference !== undefined) kept[key] = difference;
    }
    return Object.keys(kept).length === 0 ? undefined : kept;
  }
  return value;
}

/** The theme without the values that equal Mantine's defaults. The input is not mutated. */
export function omitThemeDefaults(
  theme: MantineThemeOverride,
  defaults: Readonly<JsonObject> = DEFAULT_THEME_SERIALIZABLE as JsonObject,
): MantineThemeOverride {
  return (differenceFrom(theme, defaults) ?? {}) as MantineThemeOverride;
}
