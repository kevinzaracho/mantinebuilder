/**
 * The font list the AI may choose from. It is the same list the font picker loads (the same query
 * key and data), so the cache is shared and the ids are the ones a theme's fontFamily stores.
 */

import type { QueryClient } from "@tanstack/react-query";

interface FontListItem {
  id: string;
  subsets: string[];
}

export const FONT_LIST_QUERY_KEY = ["font-list"] as const;

export async function fetchFontList(signal?: AbortSignal): Promise<FontListItem[]> {
  const query = new URLSearchParams({ subsets: "latin", type: "google" });
  const response = await fetch(`https://api.fontsource.org/v1/fonts?${query.toString()}`, {
    signal,
  });
  if (!response.ok) {
    throw new Error("Network response was not ok");
  }
  const json = (await response.json()) as FontListItem[];
  return json.filter((font) => font.subsets.includes("latin"));
}

/** Font ids for the catalog. Empty when the list cannot be loaded: the AI then skips fonts. */
export async function loadFontIds(queryClient: QueryClient): Promise<string[]> {
  try {
    const fonts = await queryClient.ensureQueryData({
      queryKey: FONT_LIST_QUERY_KEY,
      queryFn: ({ signal }) => fetchFontList(signal),
      staleTime: Infinity,
    });
    return fonts.map((font) => font.id);
  } catch {
    return [];
  }
}
