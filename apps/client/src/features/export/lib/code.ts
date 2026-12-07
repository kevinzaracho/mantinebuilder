/**
 * Thin, pure wrappers around @mantinebuilder/codegen. They hold the decisions the export UI makes on
 * top of the engine: which canvas background counts as "none", how theme fonts are resolved and
 * how the install command is built.
 */

import {
  generatePageCode,
  generateThemeCode,
  type GeneratedFile,
  type GeneratedPage,
} from "@mantinebuilder/codegen";
import type { MantineThemeOverride, PageNode, PageSettings } from "@shared/schemas";
import type { ExportLanguage } from "../types";
import { omitThemeDefaults } from "./theme-defaults";

/** The editor's default canvas background. Exporting it would only add a no-op wrapper. */
export const DEFAULT_CANVAS_BACKGROUND = "var(--mantine-color-body)";

export type FontFamilyResolver = (fontId: string) => string | undefined;

/** Canvas background worth exporting: trimmed, and undefined for empty or the editor default. */
export function normalizeCanvasBackground(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  if (trimmed === undefined || trimmed === "" || trimmed === DEFAULT_CANVAS_BACKGROUND) {
    return undefined;
  }
  return trimmed;
}

/** Page settings in the shape codegen reads, or undefined when there is nothing to export. */
export function toCodegenSettings(settings: PageSettings | null): PageSettings {
  const backgroundColor = normalizeCanvasBackground(settings?.canvas?.backgroundColor);
  return backgroundColor === undefined ? undefined : { canvas: { backgroundColor } };
}

export interface PageCodeInput {
  name: string;
  nodes: readonly PageNode[];
  canvasBackground?: string | null | undefined;
  language: ExportLanguage;
  resolveFontFamily?: FontFamilyResolver | undefined;
}

export function buildPageCode(input: PageCodeInput): GeneratedPage {
  return generatePageCode(input.nodes, {
    componentName: input.name,
    language: input.language,
    canvasBackground: normalizeCanvasBackground(input.canvasBackground),
    ...(input.resolveFontFamily === undefined
      ? {}
      : { resolveFontFamily: input.resolveFontFamily }),
  });
}

/**
 * Replaces Fontsource ids in the theme's font families with CSS values (`'Inter', sans-serif`),
 * the same way the project export does. Unknown values (for example the default system stack)
 * are kept as they are. The input is not mutated.
 */
export function resolveThemeFontFamilies(
  theme: MantineThemeOverride,
  resolve: FontFamilyResolver | undefined,
): MantineThemeOverride {
  if (resolve === undefined) return theme;
  const next: Record<string, unknown> = { ...theme };
  for (const key of ["fontFamily", "fontFamilyMonospace"] as const) {
    const value = next[key];
    if (typeof value === "string") next[key] = resolve(value) ?? value;
  }
  const headings = next.headings as { fontFamily?: unknown } | undefined;
  if (headings !== undefined && typeof headings.fontFamily === "string") {
    next.headings = {
      ...headings,
      fontFamily: resolve(headings.fontFamily) ?? headings.fontFamily,
    };
  }
  return next as MantineThemeOverride;
}

export interface ThemeCodeInput {
  theme: MantineThemeOverride;
  language: ExportLanguage;
  resolveFontFamily?: FontFamilyResolver | undefined;
}

/** `theme.ts` / `theme.js` with only the values that differ from Mantine's defaults. */
export function buildThemeCode(input: ThemeCodeInput): GeneratedFile {
  const theme = resolveThemeFontFamilies(omitThemeDefaults(input.theme), input.resolveFontFamily);
  return generateThemeCode(theme, { language: input.language === "tsx" ? "ts" : "js" });
}

/** `pnpm add pkg@version ...` for the packages a file imports, or null when it imports none. */
export function buildInstallCommand(dependencies: Readonly<Record<string, string>>): string | null {
  const entries = Object.entries(dependencies).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  if (entries.length === 0) return null;
  return `pnpm add ${entries.map(([name, version]) => `${name}@${version}`).join(" ")}`;
}

/** Last segment of a project path: `src/pages/Home.tsx` becomes `Home.tsx`. */
export function fileNameOf(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? path : path.slice(index + 1);
}
