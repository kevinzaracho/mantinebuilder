import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { ProjectFont } from "@mantinebuilder/codegen";
import { createFontResolver, loadProjectFonts } from "../lib/fonts";
import type { FontFamilyResolver } from "../lib/code";

const NO_FONTS: readonly ProjectFont[] = [];

export interface ExportFonts {
  fonts: readonly ProjectFont[];
  /** Maps a font id to a CSS family for the code generator. */
  resolve: FontFamilyResolver;
  /** True while font data is still being fetched. */
  isLoading: boolean;
}

/**
 * Looks up Fontsource data for the given ids, the registry the editors use. Fonts that cannot be
 * fetched are left out: their ids stay as they are in the generated code.
 */
export function useExportFonts(ids: readonly string[]): ExportFonts {
  const key = [...new Set(ids)].sort().join(",");
  const query = useQuery({
    queryKey: ["export", "fonts", key],
    queryFn: () => loadProjectFonts(key.split(",")),
    enabled: key !== "",
    staleTime: Infinity,
  });
  const fonts = query.data ?? NO_FONTS;
  const resolve = useMemo(() => createFontResolver(fonts), [fonts]);
  return { fonts, resolve, isLoading: key !== "" && query.isPending };
}
