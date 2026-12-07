import type { MantineThemeOverride } from "@mantinebuilder/shared/schemas";
import { NameAllocator, isBindableIdentifier, toCamelCase } from "./identifiers";
import {
  RawCode,
  formatValue,
  isPrintable,
  orderedEntries,
  propertyKey,
  toLiteral,
} from "./literals";
import { GENERATED_VERSIONS } from "./versions";
import type { GeneratedFile, ThemeCodeOptions } from "./types";

/** Top-level theme keys in the order they are written (Mantine documentation order). */
const THEME_KEY_ORDER = [
  "primaryColor",
  "primaryShade",
  "autoContrast",
  "luminanceThreshold",
  "white",
  "black",
  "colors",
  "fontFamily",
  "fontFamilyMonospace",
  "headings",
  "fontSmoothing",
  "focusRing",
  "scale",
  "respectReducedMotion",
  "cursorType",
  "defaultRadius",
  "radius",
  "spacing",
  "fontSizes",
  "lineHeights",
  "breakpoints",
  "shadows",
  "defaultGradient",
] as const;

const CORNER_SHAPE_PRESETS = new Set(["round", "squircle", "bevel", "scoop", "notch", "square"]);

/** Valid CSS `corner-shape` values the theme may carry (same rule as the theme schema). */
export function isValidCornerShape(value: unknown): value is string {
  if (typeof value !== "string") return false;
  return CORNER_SHAPE_PRESETS.has(value) || /^superellipse\(-?[\d.]+\)$/.test(value);
}

/**
 * Drops undefined, null, empty strings and empty containers, recursively. Returns undefined
 * when nothing is left. Never mutates its input.
 */
export function pruneValue(value: unknown): unknown {
  if (value === undefined || value === null || value === "") return undefined;
  if (value instanceof RawCode) return value;
  if (Array.isArray(value)) return value.length === 0 ? undefined : value;
  if (typeof value === "object") {
    const kept: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const pruned = pruneValue(item);
      if (pruned !== undefined) kept[key] = pruned;
    }
    return Object.keys(kept).length === 0 ? undefined : kept;
  }
  return isPrintable(value) ? value : undefined;
}

function colorDeclaration(identifier: string, tuple: unknown[], typed: boolean): string {
  // Mantine's MantineColorsTuple has exactly 10 shades. Other lengths are cast instead.
  const annotate = typed && tuple.length === 10;
  const cast = typed && tuple.length !== 10;
  const head = `const ${identifier}${annotate ? ": MantineColorsTuple" : ""} = `;
  const suffix = cast ? " as MantineColorsTuple;" : ";";
  return `${head}${formatValue(tuple, 0, head.length, suffix.length)}${suffix}`;
}

/**
 * Generates `theme.ts`: `createTheme({...})` with keys in a stable order. Colors become typed
 * constants (`MantineColorsTuple`). Empty values are skipped and the theme's `cornerShape` is
 * exported as a constant, because Mantine has no such key.
 */
export function generateThemeCode(
  theme: MantineThemeOverride,
  options: ThemeCodeOptions = {},
): GeneratedFile {
  const language = options.language ?? "ts";
  const typed = language === "ts";
  const requestedExport = options.exportName ?? "theme";
  const exportName = isBindableIdentifier(requestedExport)
    ? requestedExport
    : toCamelCase(requestedExport, "theme");
  const allocator = new NameAllocator([
    "createTheme",
    "MantineColorsTuple",
    exportName,
    "cornerShape",
  ]);

  const source = theme as Record<string, unknown>;
  const declarations: string[] = [];
  const colorRefs: Record<string, RawCode> = {};
  const colors = pruneValue(source.colors);
  if (colors !== undefined && typeof colors === "object" && !Array.isArray(colors)) {
    for (const [name, tuple] of orderedEntries(colors as Record<string, unknown>)) {
      if (!Array.isArray(tuple)) continue;
      const identifier = allocator.allocate(`${toCamelCase(name, "color")}Colors`);
      declarations.push(colorDeclaration(identifier, tuple, typed));
      colorRefs[name] = new RawCode(identifier);
    }
  }

  const entries: [string, unknown][] = [];
  for (const key of THEME_KEY_ORDER) {
    const value =
      key === "colors"
        ? Object.keys(colorRefs).length > 0
          ? colorRefs
          : undefined
        : pruneValue(source[key]);
    if (value !== undefined) entries.push([key, value]);
  }

  const importNames = ["createTheme"];
  if (typed && declarations.length > 0) importNames.push("type MantineColorsTuple");
  const lines: string[] = [`import { ${importNames.join(", ")} } from "@mantine/core";`, ""];

  if (declarations.length > 0) {
    lines.push(...declarations, "");
  }

  if (entries.length === 0) {
    lines.push(`export const ${exportName} = createTheme({});`);
  } else {
    lines.push(`export const ${exportName} = createTheme({`);
    for (const [key, value] of entries) {
      const head = `  ${propertyKey(key)}: `;
      lines.push(`${head}${formatValue(value, 2, head.length, 1)},`);
    }
    lines.push("});");
  }

  if (isValidCornerShape(source.cornerShape)) {
    lines.push("", `export const cornerShape = ${toLiteral(source.cornerShape)};`);
  }
  lines.push("");

  return {
    path: `src/theme.${typed ? "ts" : "js"}`,
    code: lines.join("\n"),
    dependencies: { "@mantine/core": GENERATED_VERSIONS["@mantine/core"] },
  };
}
