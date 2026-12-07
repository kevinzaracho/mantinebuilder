/**
 * Font registry glue. The app's registry is Fontsource (@mantinebuilder/fonts): nodes and themes store
 * Fontsource ids, and `fetchFont` / `useFonts` resolve them to a family and category.
 */

import { fetchFont, type FontSource } from "@mantinebuilder/fonts";
import type { ProjectFont } from "@mantinebuilder/codegen";
import type { MantineThemeOverride, PageNode } from "@shared/schemas";
import type { FontFamilyResolver } from "./code";

/** Fontsource ids are lowercase kebab-case. Anything else (a CSS stack, for example) is not one. */
const FONTSOURCE_ID = /^[a-z0-9][a-z0-9-]*$/;

export function isFontsourceId(value: unknown): value is string {
  return typeof value === "string" && FONTSOURCE_ID.test(value);
}

function isNodeLike(value: unknown): value is PageNode {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { type?: unknown }).type === "string"
  );
}

/** Every `ff` font id used in a page, including nodes inside slot props. */
export function collectNodeFontIds(
  nodes: readonly PageNode[],
  into: Set<string> = new Set<string>(),
): Set<string> {
  for (const node of nodes) {
    const props = node.props ?? {};
    if (isFontsourceId(props.ff)) into.add(props.ff);
    for (const value of Object.values(props)) {
      if (isNodeLike(value)) collectNodeFontIds([value], into);
    }
    if (node.children !== undefined) collectNodeFontIds(node.children, into);
  }
  return into;
}

/** Fontsource ids in the theme's font families (body, monospace and headings). */
export function collectThemeFontIds(theme: MantineThemeOverride | null | undefined): string[] {
  if (theme === null || theme === undefined) return [];
  const source = theme as {
    fontFamily?: unknown;
    fontFamilyMonospace?: unknown;
    headings?: { fontFamily?: unknown };
  };
  return [source.fontFamily, source.fontFamilyMonospace, source.headings?.fontFamily].filter(
    isFontsourceId,
  );
}

/** Fontsource categories that are not CSS generic families, mapped to one that is. */
const GENERIC_FAMILY: Readonly<Record<string, string>> = {
  serif: "serif",
  "sans-serif": "sans-serif",
  monospace: "monospace",
  handwriting: "cursive",
  display: "sans-serif",
  other: "sans-serif",
};

export function toProjectFont(font: FontSource): ProjectFont {
  return {
    id: font.id,
    family: font.family,
    category: GENERIC_FAMILY[font.category] ?? "sans-serif",
    weights: font.weights,
  };
}

/** Resolver in the shape codegen expects: font id to `'Family', generic`. Unknown ids give undefined. */
export function createFontResolver(fonts: readonly ProjectFont[]): FontFamilyResolver {
  const byId = new Map(fonts.map((font) => [font.id, font]));
  return (fontId) => {
    const font = byId.get(fontId);
    if (font === undefined) return undefined;
    const family = font.family.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    return `'${family}', ${font.category ?? "sans-serif"}`;
  };
}

/** Loads the given Fontsource ids. Ids that cannot be fetched are left out. */
export async function loadProjectFonts(ids: Iterable<string>): Promise<ProjectFont[]> {
  const unique = [...new Set(ids)].sort();
  const loaded = await Promise.all(unique.map((id) => fetchFont(id)));
  return loaded.filter((font): font is FontSource => font !== null).map(toProjectFont);
}
