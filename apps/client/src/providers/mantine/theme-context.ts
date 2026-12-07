import { createContext, useContext } from "react";
import type { MantineThemeOverride } from "@mantine/core";

/**
 * Context that provides the raw resolved theme data (MantineThemeOverride)
 * for the current project/theme, regardless of the editor theme toggle.
 * Used by IframeCanvas to always send the project theme to the canvas.
 */
export const ThemeDataContext = createContext<MantineThemeOverride | null>(null);

/** Hook to access the raw project theme data (for iframe canvas) */
export function useCurrentThemeData(): MantineThemeOverride | null {
  return useContext(ThemeDataContext);
}

/**
 * Context that provides a map of theme-level font IDs → resolved CSS font-family strings.
 * e.g. { "nunito": "'Nunito', sans-serif" }
 * Used by IframeCanvas to enrich the fontFamilyMap sent to the canvas iframe.
 */
export const ThemeFontMapContext = createContext<Record<string, string>>({});

/** Hook to access theme-level font ID → CSS font-family mapping */
export function useThemeFontMap(): Record<string, string> {
  return useContext(ThemeFontMapContext);
}
