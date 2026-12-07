/**
 * CSS custom properties for a theme, named the way Mantine names its own. A page that loads the
 * export gets the same `--mantine-*` tokens the editor preview uses, so the variables can be copied
 * into plain CSS or another app.
 *
 * Breakpoints are exported too, but CSS cannot read custom properties inside media queries, so they
 * are documentation only.
 */

import type { MantineThemeOverride } from "@shared/schemas";
import { parseHexColor } from "./color-contrast";
import { primaryShadeFor } from "./theme-contrast";

const DEFAULT_WHITE = "#ffffff";
const DEFAULT_BLACK = "#000000";
const DEFAULT_DARK_BODY = "#1a1b1e";
const DEFAULT_DARK_TEXT = "#c1c2c5";

/** Values may be theme inputs that are numbers or strings; they are written with String(). */
type Declarations = Array<[name: string, value: unknown]>;

/** Mantine sizes are 16px-based rem values. Plain numbers become rem, strings stay as written. */
function sizeValue(value: number | string): string {
  return typeof value === "number" ? `${value / 16}rem` : value;
}

function sizeDeclarations(
  group: Record<string, number | string> | undefined,
  prefix: string,
): Declarations {
  if (!group) return [];
  return Object.entries(group).map(([key, value]): [string, string] => [
    `--mantine-${prefix}-${key}`,
    sizeValue(value),
  ]);
}

function paletteDeclarations(colors: Record<string, readonly string[]> | undefined): Declarations {
  if (!colors) return [];
  return Object.entries(colors).flatMap(([name, shades]) =>
    shades.map((hex, index): [string, string] => [`--mantine-color-${name}-${index}`, hex]),
  );
}

/** Primary tokens for one scheme. Mantine derives them from the scheme's primary shade. */
function primaryDeclarations(theme: MantineThemeOverride, scheme: "light" | "dark"): Declarations {
  const primary = theme.primaryColor ?? "blue";
  const shade = primaryShadeFor(theme, scheme);
  const hover = shade === 9 ? 8 : shade + 1;
  const declarations: Declarations = [
    ["--mantine-primary-color-filled", `var(--mantine-color-${primary}-${shade})`],
    ["--mantine-primary-color-filled-hover", `var(--mantine-color-${primary}-${hover})`],
    ["--mantine-primary-color-light-color", `var(--mantine-color-${primary}-${shade})`],
  ];
  const base = parseHexColor(theme.colors?.[primary]?.[shade] ?? "");
  if (base) {
    const { r, g, b } = base;
    declarations.push(["--mantine-primary-color-light", `rgba(${r}, ${g}, ${b}, 0.1)`]);
    declarations.push(["--mantine-primary-color-light-hover", `rgba(${r}, ${g}, ${b}, 0.12)`]);
  }
  return declarations;
}

function declarationsBlock(selector: string, declarations: Declarations): string {
  const lines = declarations.map(([name, value]) => `  ${name}: ${String(value)};`);
  return `${selector} {\n${lines.join("\n")}\n}`;
}

/** Builds the `:root` block and the dark-scheme block for a theme. Output is deterministic. */
export function themeToCssVariables(theme: MantineThemeOverride): string {
  const primary = theme.primaryColor ?? "blue";
  const defaultRadius = theme.defaultRadius;
  const resolvedDefaultRadius =
    defaultRadius === undefined
      ? []
      : ([
          [
            "--mantine-radius-default",
            typeof defaultRadius === "number"
              ? sizeValue(defaultRadius)
              : (theme.radius?.[defaultRadius] ?? defaultRadius),
          ],
        ] satisfies Declarations);

  const root: Declarations = [
    ["--mantine-color-white", theme.white ?? DEFAULT_WHITE],
    ["--mantine-color-black", theme.black ?? DEFAULT_BLACK],
    ["--mantine-color-body", theme.white ?? DEFAULT_WHITE],
    ["--mantine-color-text", theme.black ?? DEFAULT_BLACK],
    ...paletteDeclarations(theme.colors),
    ...Array.from({ length: 10 }, (_, index): [string, string] => [
      `--mantine-primary-color-${index}`,
      `var(--mantine-color-${primary}-${index})`,
    ]),
    ["--mantine-font-family", theme.fontFamily ?? "system-ui"],
    ["--mantine-font-family-monospace", theme.fontFamilyMonospace ?? "monospace"],
    ["--mantine-font-family-headings", theme.headings?.fontFamily ?? "inherit"],
    ["--mantine-heading-font-weight", String(theme.headings?.fontWeight ?? 700)],
    ...sizeDeclarations(theme.spacing, "spacing"),
    ...sizeDeclarations(theme.radius, "radius"),
    ...resolvedDefaultRadius,
    ...sizeDeclarations(theme.fontSizes, "font-size"),
    ...sizeDeclarations(theme.lineHeights, "line-height"),
    ...sizeDeclarations(theme.shadows, "shadow"),
    ...sizeDeclarations(theme.breakpoints, "breakpoint"),
    ...sizeDeclarations(theme.fontWeights, "font-weight"),
    ...primaryDeclarations(theme, "light"),
  ];

  const dark: Declarations = [
    ["--mantine-color-body", theme.colors?.dark?.[7] ?? DEFAULT_DARK_BODY],
    ["--mantine-color-text", theme.colors?.dark?.[0] ?? DEFAULT_DARK_TEXT],
    ...primaryDeclarations(theme, "dark"),
  ];

  return (
    [
      "/* Generated from the Mantine Builder theme editor. */",
      declarationsBlock(":root", root),
      declarationsBlock(':root[data-mantine-color-scheme="dark"]', dark),
    ].join("\n\n") + "\n"
  );
}
