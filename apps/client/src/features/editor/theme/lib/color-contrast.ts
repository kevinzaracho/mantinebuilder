/**
 * WCAG 2.x contrast math. Pure functions: no React, no Mantine.
 *
 * Thresholds follow WCAG 2.2: AA needs 4.5:1 for normal text and 3:1 for large text, AAA needs
 * 7:1 and 4.5:1.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export const WCAG_AA_NORMAL = 4.5;
export const WCAG_AA_LARGE = 3;
export const WCAG_AAA_NORMAL = 7;
export const WCAG_AAA_LARGE = 4.5;

const HEX_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Parses `#rgb` or `#rrggbb`. Returns null for anything else (named colors, var(), oklch). */
export function parseHexColor(value: string): Rgb | null {
  const match = HEX_PATTERN.exec(value.trim());
  if (!match) return null;
  const raw = match[1] ?? "";
  const digits =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  return {
    r: Number.parseInt(digits.slice(0, 2), 16),
    g: Number.parseInt(digits.slice(2, 4), 16),
    b: Number.parseInt(digits.slice(4, 6), 16),
  };
}

function clampChannel(channel: number): number {
  return Math.min(255, Math.max(0, Math.round(channel)));
}

export function toHex({ r, g, b }: Rgb): string {
  const hex = [r, g, b].map((channel) => clampChannel(channel).toString(16).padStart(2, "0"));
  return `#${hex.join("")}`;
}

/** Relative luminance of an sRGB color (WCAG 2.x definition). Ranges from 0 (black) to 1. */
export function relativeLuminance({ r, g, b }: Rgb): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Contrast ratio between two colors, from 1 (identical) to 21 (black on white). */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Composites `foreground` over `background` with the given opacity (0 to 1). */
export function blendOver(foreground: Rgb, background: Rgb, alpha: number): Rgb {
  const mix = (f: number, b: number) => f * alpha + b * (1 - alpha);
  return {
    r: Math.round(mix(foreground.r, background.r)),
    g: Math.round(mix(foreground.g, background.g)),
    b: Math.round(mix(foreground.b, background.b)),
  };
}

export interface WcagVerdict {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
}

export function wcagVerdict(ratio: number): WcagVerdict {
  return {
    ratio,
    aaNormal: ratio >= WCAG_AA_NORMAL,
    aaLarge: ratio >= WCAG_AA_LARGE,
    aaaNormal: ratio >= WCAG_AAA_NORMAL,
    aaaLarge: ratio >= WCAG_AAA_LARGE,
  };
}

/**
 * Formats a ratio as "4.62:1". The value is floored, not rounded, so a display never shows 4.50
 * for a color that actually misses 4.5:1.
 */
export function formatContrastRatio(ratio: number): string {
  const floored = Math.floor(ratio * 100) / 100;
  return `${floored.toFixed(2)}:1`;
}
