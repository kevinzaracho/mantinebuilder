/**
 * Builds the Mantine theme for a preview pane from theme data. Mirrors the app provider: fonts are
 * resolved from their ids, injected, and merged over Mantine's defaults. The preview gets this
 * theme through a nested provider, so the editor chrome keeps its own look.
 */

import {
  createTheme,
  DEFAULT_THEME,
  mergeMantineTheme,
  type MantineThemeOverride,
} from "@mantine/core";
import { useMemo } from "react";
import type { MantineThemeOverride as ThemeData } from "@shared/schemas";
import { useFontsourceById } from "@hooks/fonts/use-fontsource-by-id";
import { useInjectFontsourceSubset } from "@hooks/fonts/use-inject-fontsource-subset";

function customFontId(value: string | undefined, fallback: string | undefined): string | undefined {
  return value && value !== fallback ? value : undefined;
}

export function usePreviewMantineTheme(data: ThemeData | null) {
  const { data: bodyFont } = useFontsourceById(
    customFontId(data?.fontFamily, DEFAULT_THEME.fontFamily),
  );
  const { data: monospaceFont } = useFontsourceById(
    customFontId(data?.fontFamilyMonospace, DEFAULT_THEME.fontFamilyMonospace),
  );
  const { data: headingsFont } = useFontsourceById(
    customFontId(data?.headings?.fontFamily, DEFAULT_THEME.headings.fontFamily),
  );

  useInjectFontsourceSubset(bodyFont, "latin");
  useInjectFontsourceSubset(monospaceFont, "latin");
  useInjectFontsourceSubset(headingsFont, "latin");

  return useMemo(() => {
    const fonts: Record<string, unknown> = {};
    if (bodyFont) fonts.fontFamily = `'${bodyFont.family}', ${bodyFont.category}`;
    if (monospaceFont) {
      fonts.fontFamilyMonospace = `'${monospaceFont.family}', ${monospaceFont.category}`;
    }
    if (headingsFont) {
      fonts.headings = {
        ...data?.headings,
        fontFamily: `'${headingsFont.family}', ${headingsFont.category}`,
      };
    }

    const override = createTheme({
      ...(data as MantineThemeOverride | null),
      ...fonts,
    } as MantineThemeOverride);
    return mergeMantineTheme(DEFAULT_THEME, override);
  }, [data, bodyFont, monospaceFont, headingsFont]);
}
