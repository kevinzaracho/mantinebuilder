/**
 * Fontsource Core Utilities
 *
 * Pure functions to fetch and inject fonts from Fontsource API.
 * No React dependencies - can be used anywhere.
 */

import type { FontSource } from "./types";

// Cache to avoid duplicate fetches
const fontCache = new Map<string, FontSource>();
const loadingPromises = new Map<string, Promise<FontSource | null>>();
const injectedFonts = new Set<string>();

/**
 * Fetch font data from Fontsource API
 */
export async function fetchFont(fontId: string): Promise<FontSource | null> {
  // Return from cache if available
  if (fontCache.has(fontId)) {
    return fontCache.get(fontId)!;
  }

  // Return existing promise if already loading
  if (loadingPromises.has(fontId)) {
    return loadingPromises.get(fontId)!;
  }

  const promise = (async () => {
    try {
      const response = await fetch(`https://api.fontsource.org/v1/fonts/${fontId}`);
      if (!response.ok) {
        console.warn(`Font not found: ${fontId}`);
        return null;
      }
      const data = (await response.json()) as FontSource;
      fontCache.set(fontId, data);
      return data;
    } catch (error) {
      console.error(`Error fetching font ${fontId}:`, error);
      return null;
    } finally {
      loadingPromises.delete(fontId);
    }
  })();

  loadingPromises.set(fontId, promise);
  return promise;
}

/**
 * Check if a font has already been injected
 */
export function isFontInjected(fontId: string): boolean {
  return (
    injectedFonts.has(fontId) || !!document.querySelector(`style[data-fontsource="${fontId}"]`)
  );
}

/**
 * Inject font-face CSS for a Fontsource font
 */
export function injectFontFace(font: FontSource, subset: string = "latin"): void {
  // Avoid duplicate injections
  if (isFontInjected(font.id)) {
    injectedFonts.add(font.id);
    return;
  }

  const style = document.createElement("style");
  style.setAttribute("data-fontsource", font.id);

  let fontFaceCss = "";
  let foundAtLeastOne = false;

  try {
    for (const [weightKey, weight] of Object.entries(font.variants)) {
      for (const [styleKey, variant] of Object.entries(weight)) {
        const subsetData = variant[subset];
        const url = subsetData?.url?.woff2;
        if (!url) continue;

        foundAtLeastOne = true;

        // Preload the font file
        if (!document.querySelector(`link[href="${url}"]`)) {
          const link = document.createElement("link");
          link.rel = "preload";
          link.as = "font";
          link.href = url;
          link.type = "font/woff2";
          link.crossOrigin = "anonymous";
          document.head.appendChild(link);
        }

        fontFaceCss += `
          @font-face {
            font-family: '${font.family}';
            src: url('${url}') format('woff2');
            font-weight: ${weightKey};
            font-style: ${styleKey};
            font-display: swap;
            unicode-range: ${font.unicodeRange?.[subset] ?? "U+0000-00FF"};
          }
        `;
      }
    }

    if (foundAtLeastOne) {
      style.textContent = fontFaceCss.trim();
      document.head.appendChild(style);
      injectedFonts.add(font.id);
    }
  } catch (err) {
    console.error("Error injecting font:", err);
  }
}

/**
 * Load and inject a font by its Fontsource ID.
 * Returns the CSS font-family name to use.
 */
export async function loadFont(fontId: string, subset: string = "latin"): Promise<string | null> {
  const font = await fetchFont(fontId);
  if (!font) return null;

  injectFontFace(font, subset);
  return font.family;
}

/**
 * Get CSS font-family value with fallbacks
 */
export function getFontFamilyCss(
  fontFamily: string | undefined,
  fallback: string = "system-ui, -apple-system, sans-serif",
): string {
  if (!fontFamily) return fallback;
  return `'${fontFamily}', ${fallback}`;
}

/**
 * Clear font cache (useful for testing)
 */
export function clearFontCache(): void {
  fontCache.clear();
  loadingPromises.clear();
  injectedFonts.clear();
}
