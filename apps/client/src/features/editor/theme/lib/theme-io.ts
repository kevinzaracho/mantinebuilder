/**
 * Theme JSON import and export. Imports go through the shared zod schema, so a file that the
 * server would reject is reported here with the path of each problem.
 */

import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import { MantineThemeOverrideSchema, type MantineThemeOverride } from "@shared/schemas";
import { deepMerge } from "@lib/utils/deep-merge";

/** The store always holds a full theme: the Mantine defaults with the theme's own values on top. */
export function themeWithDefaults(
  data: MantineThemeOverride | null | undefined,
): MantineThemeOverride {
  return deepMerge(
    { ...DEFAULT_THEME_SERIALIZABLE } as Record<string, unknown>,
    { ...data } as Record<string, unknown>,
  ) as MantineThemeOverride;
}

/** Mantine's default theme in the shape of a theme override, for resets and diffs. */
// Mantine's theme type is wider than the schema type (tuples, extra keys), so go through unknown.
export const MANTINE_DEFAULTS = DEFAULT_THEME_SERIALIZABLE as unknown as MantineThemeOverride;

export type ThemeImportResult =
  | { ok: true; theme: MantineThemeOverride }
  | { ok: false; reason: "invalid-json" }
  | { ok: false; reason: "invalid-theme"; issues: string[] };

/** Parses theme JSON text and validates it. Never throws. */
export function parseThemeJson(text: string): ThemeImportResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, reason: "invalid-json" };
  }

  const parsed = MantineThemeOverrideSchema.safeParse(value);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "theme";
      return `${path}: ${issue.message}`;
    });
    return { ok: false, reason: "invalid-theme", issues };
  }

  return { ok: true, theme: parsed.data };
}

/** Pretty JSON with a trailing newline, the way the export file is written. */
export function serializeThemeJson(theme: MantineThemeOverride | null): string {
  return `${JSON.stringify(theme ?? {}, null, 2)}\n`;
}

/** File name for an export, for example "Ocean theme.json" becomes "ocean-theme.theme.json". */
export function themeFileName(name: string, extension: "json" | "css"): string {
  const slug =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "theme";
  return extension === "json" ? `${slug}.theme.json` : `${slug}.theme.css`;
}
