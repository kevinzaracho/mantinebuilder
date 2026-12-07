import { useEffect, useLayoutEffect, useRef, useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MantineBuilderIcon } from "./MantineBuilderIcon";

const useIsomorphicEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// --- Internals ---

function toBase64(str: string): string {
  const uint8Array = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < uint8Array.length; i++) {
    binary += String.fromCharCode(uint8Array[i]);
  }
  return btoa(binary);
}

const MIME_TYPES: Record<string, string> = {
  ico: "image/x-icon",
  png: "image/png",
  svg: "image/svg+xml",
  gif: "image/gif",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

function inferMimeType(url: string): string | undefined {
  if (url.startsWith("data:")) {
    const match = url.match(/^data:([^;]+);/);
    return match?.[1];
  }
  const ext = url.split(".").pop()?.toLowerCase() ?? "";
  return MIME_TYPES[ext];
}

/**
 * Low-level hook that replaces the browser's favicon with the given URL.
 * Restores the original favicons on cleanup.
 */
export function useFavicon(input: string) {
  const linkRef = useRef<HTMLLinkElement | null>(null);
  const originalFaviconsRef = useRef<HTMLLinkElement[]>([]);

  useIsomorphicEffect(() => {
    if (!input) return;

    // Save all original favicons once
    if (originalFaviconsRef.current.length === 0) {
      originalFaviconsRef.current = Array.from(
        document.querySelectorAll<HTMLLinkElement>('link[rel*="icon"]'),
      );
    }

    // Remove current favicons
    document
      .querySelectorAll<HTMLLinkElement>('link[rel*="icon"]')
      .forEach((el) => document.head.removeChild(el));

    // Create new favicon
    const el = document.createElement("link");
    el.rel = "shortcut icon";

    const mime = inferMimeType(input);
    if (mime) el.type = mime;

    el.href = input;
    document.head.appendChild(el);
    linkRef.current = el;

    // Cleanup: restore originals
    return () => {
      if (linkRef.current) {
        document.head.removeChild(linkRef.current);
        linkRef.current = null;
      }

      originalFaviconsRef.current.forEach((originalEl) => document.head.appendChild(originalEl));
      originalFaviconsRef.current = [];
    };
  }, [input]);
}

/**
 * Generates a dynamic favicon from the MantineBuilderIcon with the given color,
 * and sets it as the browser tab icon.
 */
export function useDynamicFavicon(color: string) {
  const dataUrl = useMemo(() => {
    const markup = renderToStaticMarkup(<MantineBuilderIcon color={color} size={32} />);
    const base64 = toBase64(markup);
    return `data:image/svg+xml;base64,${base64}`;
  }, [color]);

  useFavicon(dataUrl);
}
