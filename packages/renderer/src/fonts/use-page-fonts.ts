/**
 * Hook to extract, load, and inject fonts used in a page's nodes.
 *
 * Scans all nodes for 'ff' props (font-family IDs from fontsource),
 * fetches their data, and injects the font faces.
 *
 * Returns a map of font IDs to their resolved font-family CSS values.
 */

import { useMemo } from "react";
import type { PageNode } from "@mantinebuilder/shared/schemas";
import { useFonts } from "@mantinebuilder/fonts";

/**
 * Extract all unique font IDs from page nodes recursively
 */
function extractFontIds(nodes: PageNode[]): string[] {
  const fontIds = new Set<string>();

  function traverse(node: PageNode) {
    // Check if node has 'ff' prop (font-family)
    const ff = node.props?.ff;
    if (typeof ff === "string" && ff.length > 0) {
      fontIds.add(ff);
    }

    // Recursively check children
    if (node.children) {
      for (const child of node.children) {
        traverse(child);
      }
    }
  }

  for (const node of nodes) {
    traverse(node);
  }

  return Array.from(fontIds);
}

/**
 * Hook to load and inject fonts used in page nodes.
 * Returns a map of font ID -> CSS font-family value (e.g., "'Adlam Display', sans-serif")
 *
 * @param nodes - The page nodes to extract font IDs from
 * @param additionalFontIds - Additional font IDs to load (e.g., from preview props)
 */
export function usePageFonts(nodes: PageNode[] | null | undefined, additionalFontIds?: string[]) {
  // Extract unique font IDs from nodes + additional IDs (e.g., from preview)
  const fontIds = useMemo(() => {
    const idsFromNodes = nodes ? extractFontIds(nodes) : [];
    const allIds = new Set([...idsFromNodes, ...(additionalFontIds ?? [])]);
    return Array.from(allIds);
  }, [nodes, additionalFontIds]);

  // Use the centralized fonts hook
  const { fontFamilyMap, isLoading } = useFonts(fontIds);

  return {
    fontFamilyMap,
    isLoading,
  };
}
