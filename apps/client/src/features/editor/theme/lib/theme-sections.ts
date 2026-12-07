/**
 * Theme editor sections and the controls inside them. Pure data plus search, so the section
 * navigation, the reset buttons and the search box share one source of truth.
 */

import type { MantineThemeOverride } from "@shared/schemas";

export const THEME_SECTIONS = [
  "colors",
  "typography",
  "spacing-radius",
  "shadows",
  "breakpoints",
  "components",
  "other",
] as const;

export type ThemeSection = (typeof THEME_SECTIONS)[number];

export type ThemeKey = keyof MantineThemeOverride;

/** Every top-level theme key belongs to exactly one section. */
export const THEME_SECTION_KEYS: Record<ThemeSection, readonly ThemeKey[]> = {
  colors: [
    "colors",
    "primaryColor",
    "primaryShade",
    "autoContrast",
    "luminanceThreshold",
    "white",
    "black",
    "defaultGradient",
  ],
  typography: [
    "fontFamily",
    "fontFamilyMonospace",
    "headings",
    "fontSizes",
    "lineHeights",
    "fontWeights",
  ],
  "spacing-radius": ["scale", "spacing", "radius", "defaultRadius", "cornerShape"],
  shadows: ["shadows"],
  breakpoints: ["breakpoints"],
  components: ["focusRing", "cursorType", "respectReducedMotion"],
  other: ["fontSmoothing"],
};

const KEY_TO_SECTION = new Map<string, ThemeSection>(
  THEME_SECTIONS.flatMap((section) => THEME_SECTION_KEYS[section].map((key) => [key, section])),
);

/** Section that owns a top-level theme key. Unknown keys go to "other". */
export function sectionForKey(key: string): ThemeSection {
  return KEY_TO_SECTION.get(key) ?? "other";
}

/**
 * Controls rendered in the editor. `keywords` carries both languages, so the search finds a control
 * whichever language the UI is in.
 */
export interface ThemeControlEntry {
  id: string;
  section: ThemeSection;
  keywords: readonly string[];
}

export const THEME_CONTROLS: readonly ThemeControlEntry[] = [
  { id: "white", section: "colors", keywords: ["white", "blanco"] },
  { id: "black", section: "colors", keywords: ["black", "negro"] },
  {
    id: "palette",
    section: "colors",
    keywords: ["palette", "colors", "paleta", "colores", "tonos"],
  },
  { id: "primary-color", section: "colors", keywords: ["primary", "brand", "principal", "marca"] },
  { id: "primary-shade", section: "colors", keywords: ["shade", "tono", "primary shade"] },
  { id: "auto-contrast", section: "colors", keywords: ["auto contrast", "contraste", "contrast"] },
  {
    id: "luminance-threshold",
    section: "colors",
    keywords: ["luminance", "luminosidad", "threshold", "umbral"],
  },
  {
    id: "default-gradient",
    section: "colors",
    keywords: ["gradient", "degradado", "gradiente"],
  },
  {
    id: "font-family",
    section: "typography",
    keywords: ["font", "fuente", "family", "body", "texto", "typography", "tipografia"],
  },
  {
    id: "font-family-monospace",
    section: "typography",
    keywords: ["monospace", "monoespaciada", "code", "codigo"],
  },
  {
    id: "headings-font",
    section: "typography",
    keywords: ["headings", "titulos", "encabezados", "heading font"],
  },
  {
    id: "headings-weight",
    section: "typography",
    keywords: ["heading weight", "headings weight", "weight", "peso", "bold", "negrita"],
  },
  { id: "headings-wrap", section: "typography", keywords: ["wrap", "balance", "ajuste"] },
  {
    id: "heading-sizes",
    section: "typography",
    keywords: ["heading sizes", "h1", "h2", "tamanos de titulo", "titulos"],
  },
  {
    id: "font-sizes",
    section: "typography",
    keywords: ["font sizes", "size", "tamano", "tamanos"],
  },
  {
    id: "line-heights",
    section: "typography",
    keywords: ["line height", "interlineado", "leading"],
  },
  { id: "scale", section: "spacing-radius", keywords: ["scale", "escala"] },
  {
    id: "spacing",
    section: "spacing-radius",
    keywords: ["spacing", "espaciado", "margin", "padding"],
  },
  { id: "radius", section: "spacing-radius", keywords: ["radius", "radio", "bordes", "corners"] },
  {
    id: "default-radius",
    section: "spacing-radius",
    keywords: ["default radius", "radio por defecto", "radio predeterminado"],
  },
  {
    id: "corner-shape",
    section: "spacing-radius",
    keywords: ["corner shape", "forma de esquinas", "squircle"],
  },
  { id: "shadows", section: "shadows", keywords: ["shadow", "sombra", "elevation", "elevacion"] },
  {
    id: "breakpoints",
    section: "breakpoints",
    keywords: ["breakpoint", "responsive", "responsivo", "pantalla", "screen"],
  },
  {
    id: "focus-ring",
    section: "components",
    keywords: ["focus", "foco", "ring", "anillo"],
  },
  { id: "cursor", section: "components", keywords: ["cursor", "puntero"] },
  {
    id: "reduced-motion",
    section: "components",
    keywords: ["motion", "movimiento", "animation", "animacion", "reduced"],
  },
  {
    id: "font-smoothing",
    section: "other",
    keywords: ["smoothing", "suavizado", "antialias", "fuente"],
  },
];

/** Lowercases and strips accents, so "Tipografía" matches "tipografia". */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Returns the ids of controls matching every word of the query. `texts` for a control are its
 * visible label, its section title and its keywords. An empty query matches everything.
 */
export function matchThemeControls(
  query: string,
  entries: ReadonlyArray<{ id: string; texts: readonly string[] }>,
): Set<string> {
  const words = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return new Set(entries.map((entry) => entry.id));
  const matches = new Set<string>();
  for (const entry of entries) {
    const haystack = normalizeSearchText(entry.texts.join(" "));
    if (words.every((word) => haystack.includes(word))) matches.add(entry.id);
  }
  return matches;
}

/**
 * Patch that puts every key of a section back to its default value. Keys without a default are
 * removed (set to undefined).
 */
export function resetPatchForSection(
  section: ThemeSection,
  defaults: Partial<MantineThemeOverride>,
): Partial<MantineThemeOverride> {
  const patch: Record<string, unknown> = {};
  for (const key of THEME_SECTION_KEYS[section]) {
    patch[key] = defaults[key];
  }
  return patch as Partial<MantineThemeOverride>;
}

/** True when any key of the section differs from the defaults. */
export function sectionDiffers(
  section: ThemeSection,
  theme: MantineThemeOverride | null,
  defaults: Partial<MantineThemeOverride>,
): boolean {
  if (!theme) return false;
  return THEME_SECTION_KEYS[section].some(
    (key) => JSON.stringify(theme[key]) !== JSON.stringify(defaults[key]),
  );
}
