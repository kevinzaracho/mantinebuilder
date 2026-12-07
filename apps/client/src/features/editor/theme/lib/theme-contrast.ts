/**
 * Contrast checks for the colors a theme produces. The model mirrors Mantine 9's default CSS
 * variable resolver, so the numbers match what components render:
 *
 * - filled: primary shade as background, white text (black when autoContrast and the shade is light)
 * - light: primary shade at 10 % (light) or 15 % (dark) over the body, with the shade as text
 * - link: primary text on the body (anchor shade)
 * - body: the theme text color on the body
 */

import {
  blendOver,
  contrastRatio,
  parseHexColor,
  relativeLuminance,
  toHex,
  wcagVerdict,
  WCAG_AA_NORMAL,
  type Rgb,
  type WcagVerdict,
} from "./color-contrast";

export type ContrastScheme = "light" | "dark";
export type ContrastCheckId = "filled" | "light" | "link" | "body";

/** The part of a theme the contrast model reads. Missing values fall back to Mantine defaults. */
export interface ContrastThemeInput {
  colors?: Record<string, readonly string[] | undefined>;
  primaryColor?: string;
  primaryShade?: number | { light: number; dark: number };
  autoContrast?: boolean;
  luminanceThreshold?: number;
  white?: string;
  black?: string;
}

export interface ContrastCheck {
  id: ContrastCheckId;
  /** Palette shade the check uses, or null for body text. */
  shade: number | null;
  foreground: string | null;
  background: string | null;
  verdict: WcagVerdict | null;
  /** A nearby shade of the primary color that passes AA normal text, when the check fails. */
  fix: { shade: number; ratio: number } | null;
}

const FALLBACK_WHITE = "#ffffff";
const FALLBACK_BLACK = "#000000";
const FALLBACK_DARK_BODY = "#1a1b1e";
const FALLBACK_DARK_TEXT = "#c1c2c5";
const FALLBACK_LUMINANCE_THRESHOLD = 0.3;
const DEFAULT_PRIMARY_SHADE = { light: 6, dark: 8 };
const DARK_BODY_SHADE = 7;
const DARK_TEXT_SHADE = 0;
const DARK_LINK_SHADE = 4;

export const CONTRAST_CHECK_IDS: readonly ContrastCheckId[] = ["filled", "light", "link", "body"];

/** Shade the primary color uses in a scheme, clamped to the 0 to 9 palette range. */
export function primaryShadeFor(theme: ContrastThemeInput, scheme: ContrastScheme): number {
  const shade = theme.primaryShade ?? DEFAULT_PRIMARY_SHADE;
  const value = typeof shade === "number" ? shade : shade[scheme];
  return Math.min(9, Math.max(0, Math.round(value)));
}

function paletteColor(theme: ContrastThemeInput, index: number): Rgb | null {
  const scale = theme.colors?.[theme.primaryColor ?? ""];
  const hex = scale?.[Math.min(9, Math.max(0, index))];
  return hex ? parseHexColor(hex) : null;
}

function bodyColor(theme: ContrastThemeInput, scheme: ContrastScheme): Rgb | null {
  if (scheme === "dark") {
    const hex = theme.colors?.dark?.[DARK_BODY_SHADE] ?? FALLBACK_DARK_BODY;
    return parseHexColor(hex);
  }
  return parseHexColor(theme.white ?? FALLBACK_WHITE);
}

function textColor(theme: ContrastThemeInput, scheme: ContrastScheme): Rgb | null {
  if (scheme === "dark") {
    return parseHexColor(theme.colors?.dark?.[DARK_TEXT_SHADE] ?? FALLBACK_DARK_TEXT);
  }
  return parseHexColor(theme.black ?? FALLBACK_BLACK);
}

interface ColorPair {
  foreground: Rgb | null;
  background: Rgb | null;
}

/** Foreground and background for one check at a given primary shade. */
function pairFor(
  theme: ContrastThemeInput,
  scheme: ContrastScheme,
  id: ContrastCheckId,
  shade: number,
): ColorPair {
  const body = bodyColor(theme, scheme);

  if (id === "body") {
    return { foreground: textColor(theme, scheme), background: body };
  }

  if (id === "link") {
    const linkShade = scheme === "dark" ? DARK_LINK_SHADE : shade;
    return { foreground: paletteColor(theme, linkShade), background: body };
  }

  if (id === "light") {
    if (scheme === "dark") {
      const base = paletteColor(theme, Math.max(0, shade - 2));
      const text = paletteColor(theme, Math.max(0, shade - 5));
      return {
        foreground: text,
        background: base && body ? blendOver(base, body, 0.15) : null,
      };
    }
    const base = paletteColor(theme, shade);
    return {
      foreground: base,
      background: base && body ? blendOver(base, body, 0.1) : null,
    };
  }

  // filled
  const background = paletteColor(theme, shade);
  const white = parseHexColor(theme.white ?? FALLBACK_WHITE);
  const black = parseHexColor(theme.black ?? FALLBACK_BLACK);
  const threshold = theme.luminanceThreshold ?? FALLBACK_LUMINANCE_THRESHOLD;
  const useBlackText =
    Boolean(theme.autoContrast) && background !== null && relativeLuminance(background) > threshold;
  return { foreground: useBlackText ? black : white, background };
}

function evaluate(
  theme: ContrastThemeInput,
  scheme: ContrastScheme,
  id: ContrastCheckId,
  shade: number,
): { ratio: number | null; pair: ColorPair } {
  const pair = pairFor(theme, scheme, id, shade);
  if (!pair.foreground || !pair.background) return { ratio: null, pair };
  return { ratio: contrastRatio(pair.foreground, pair.background), pair };
}

/** Finds the shade closest to the current one that passes AA normal text for a check. */
function findShadeFix(
  theme: ContrastThemeInput,
  scheme: ContrastScheme,
  id: ContrastCheckId,
  currentShade: number,
): { shade: number; ratio: number } | null {
  const candidates = Array.from({ length: 10 }, (_, index) => index).sort(
    (a, b) => Math.abs(a - currentShade) - Math.abs(b - currentShade) || a - b,
  );
  for (const shade of candidates) {
    const { ratio } = evaluate(theme, scheme, id, shade);
    if (ratio !== null && ratio >= WCAG_AA_NORMAL) {
      return { shade, ratio };
    }
  }
  return null;
}

/** Runs every contrast check for one scheme. */
export function buildContrastChecks(
  theme: ContrastThemeInput,
  scheme: ContrastScheme,
): ContrastCheck[] {
  const shade = primaryShadeFor(theme, scheme);

  return CONTRAST_CHECK_IDS.map((id): ContrastCheck => {
    const checkShade = id === "body" ? null : shade;
    const { ratio, pair } = evaluate(theme, scheme, id, checkShade ?? 0);
    // Mantine pins the dark anchor to palette index 4, so only the other checks move with the shade.
    const movesWithShade =
      id === "filled" || id === "light" || (id === "link" && scheme === "light");
    const failing = ratio !== null && ratio < WCAG_AA_NORMAL;

    return {
      id,
      shade: checkShade,
      foreground: pair.foreground ? toHex(pair.foreground) : null,
      background: pair.background ? toHex(pair.background) : null,
      verdict: ratio === null ? null : wcagVerdict(ratio),
      fix: movesWithShade && failing ? findShadeFix(theme, scheme, id, shade) : null,
    };
  });
}

/** Patch that moves the primary shade of one scheme, keeping the other scheme as it was. */
export function primaryShadePatch(
  theme: ContrastThemeInput,
  scheme: ContrastScheme,
  shade: number,
): { primaryShade: { light: number; dark: number } } {
  const light = primaryShadeFor(theme, "light");
  const dark = primaryShadeFor(theme, "dark");
  return {
    primaryShade: scheme === "light" ? { light: shade, dark } : { light, dark: shade },
  };
}

/** How many checks pass AA normal text. Checks without a ratio (unreadable colors) count as failing. */
export function countAaPasses(checks: readonly ContrastCheck[]): {
  passed: number;
  total: number;
} {
  const passed = checks.filter((check) => check.verdict?.aaNormal === true).length;
  return { passed, total: checks.length };
}
