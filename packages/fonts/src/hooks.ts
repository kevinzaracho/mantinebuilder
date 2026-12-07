/**
 * React Hooks for Fontsource
 *
 * Hooks that use React Query for caching and React effects for injection.
 */

import { useEffect, useMemo } from "react";
import { useQuery, useQueries, keepPreviousData } from "@tanstack/react-query";
import type { FontSource } from "./types";
import { injectFontFace } from "./core";

/**
 * Hook to fetch a single font by ID
 */
export function useFontById(id?: string) {
  return useQuery({
    placeholderData: keepPreviousData,
    queryKey: ["font", id ?? "undefined"],
    queryFn: async ({ signal }) => {
      if (!id) return null;

      const response = await fetch(`https://api.fontsource.org/v1/fonts/${id}`, { signal });

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }

      return (await response.json()) as FontSource;
    },
    staleTime: Infinity, // Font data doesn't change
    enabled: !!id,
  });
}

/**
 * Hook to inject a font's CSS when data is available
 */
export function useInjectFont(font: FontSource | null | undefined, subset: string = "latin") {
  useEffect(() => {
    if (!font) return;
    injectFontFace(font, subset);
  }, [font, subset]);
}

/**
 * Hook to fetch and inject a font by ID
 * Returns the font data and loading state
 */
export function useFont(fontId?: string, subset: string = "latin") {
  const query = useFontById(fontId);

  useInjectFont(query.data, subset);

  return {
    font: query.data,
    family: query.data?.family ?? null,
    familyCss: query.data ? `'${query.data.family}', ${query.data.category}` : null,
    isLoading: query.isLoading,
    error: query.error,
  };
}

/**
 * Hook to load multiple fonts by IDs
 * Returns a map of font ID -> CSS font-family value
 */
export function useFonts(fontIds: string[], subset: string = "latin") {
  // Dedupe font IDs
  const uniqueIds = useMemo(() => [...new Set(fontIds)], [fontIds]);

  // Fetch all fonts in parallel
  const fontQueries = useQueries({
    queries: uniqueIds.map((id) => ({
      queryKey: ["font", id],
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const response = await fetch(`https://api.fontsource.org/v1/fonts/${id}`, { signal });
        if (!response.ok) {
          throw new Error(`Failed to fetch font: ${id}`);
        }
        return (await response.json()) as FontSource;
      },
      staleTime: Infinity,
    })),
  });

  // Inject fonts when data is available
  useEffect(() => {
    for (const query of fontQueries) {
      if (query.data) {
        injectFontFace(query.data, subset);
      }
    }
  }, [fontQueries, subset]);

  // Build map of font ID -> CSS font-family value
  const fontFamilyMap = useMemo(() => {
    const map: Record<string, string> = {};

    for (const query of fontQueries) {
      if (query.data) {
        const font = query.data;
        map[font.id] = `'${font.family}', ${font.category}`;
      }
    }

    return map;
  }, [fontQueries]);

  return {
    fontFamilyMap,
    isLoading: fontQueries.some((q) => q.isLoading),
    fonts: fontQueries.map((q) => q.data).filter(Boolean) as FontSource[],
  };
}

/**
 * Hook to load a template's font dynamically
 * Designed for use with theme templates
 */
export function useTemplateFont(fontId: string | undefined) {
  const { family, isLoading } = useFont(fontId);

  const fontFamilyCss = useMemo(() => {
    // If no fontId is provided, always use system fonts (for default Mantine theme)
    if (!fontId) return "system-ui, -apple-system, sans-serif";
    // If fontId is provided but font not loaded yet, use system fonts as fallback
    if (!family) return "system-ui, -apple-system, sans-serif";
    return `'${family}', system-ui, -apple-system, sans-serif`;
  }, [fontId, family]);

  return {
    fontFamily: fontId ? family : null,
    fontFamilyCss,
    isLoading: fontId ? isLoading : false,
  };
}

/**
 * Brand font configuration for Mantine Builder UI
 * Used across all apps for consistent branding
 */
export const brandFont = {
  id: "nunito",
  name: "Nunito",
  fontFamily: `'Nunito', sans-serif`,
} as const;

/**
 * Hook to load the brand font (Nunito) dynamically from Fontsource CDN
 * This should be called at the app root level to ensure the font is available
 */
export function useBrandFont() {
  const { font, isLoading, error } = useFont(brandFont.id);

  return {
    font,
    isLoading,
    error,
    fontFamily: brandFont.fontFamily,
  };
}
