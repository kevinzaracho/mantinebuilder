/**
 * Deterministic 10-shade Mantine color scale. Shade 6 is the base color, shades 0 to 5 mix it
 * toward white and shades 7 to 9 toward black. The same input always gives the same output.
 */

const HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Mix ratios toward white for shades 0 to 5 (lightest first). */
const TOWARD_WHITE = [0.94, 0.82, 0.68, 0.52, 0.34, 0.16];
/** Mix ratios toward black for shades 7 to 9. */
const TOWARD_BLACK = [0.14, 0.3, 0.48];

export const BASE_SHADE_INDEX = 6;

export function isHexColor(value: string): boolean {
  return HEX_PATTERN.test(value);
}

export function generateColorScale(baseColor: string): string[] | null {
  if (!isHexColor(baseColor)) {
    return null;
  }
  const base = parseHex(baseColor);
  const scale: string[] = [];
  for (const ratio of TOWARD_WHITE) {
    scale.push(toHex(mix(base, [255, 255, 255], ratio)));
  }
  scale.push(toHex(base));
  for (const ratio of TOWARD_BLACK) {
    scale.push(toHex(mix(base, [0, 0, 0], ratio)));
  }
  return scale;
}

type Rgb = [number, number, number];

function parseHex(value: string): Rgb {
  const digits = value.slice(1);
  const full =
    digits.length === 3
      ? digits
          .split("")
          .map((char) => char + char)
          .join("")
      : digits;
  const channel = (offset: number) => Number.parseInt(full.slice(offset, offset + 2), 16);
  return [channel(0), channel(2), channel(4)];
}

function mix(from: Rgb, toward: Rgb, ratio: number): Rgb {
  return [0, 1, 2].map((index) => {
    const a = from[index] ?? 0;
    const b = toward[index] ?? 0;
    return Math.round(a + (b - a) * ratio);
  }) as Rgb;
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}
