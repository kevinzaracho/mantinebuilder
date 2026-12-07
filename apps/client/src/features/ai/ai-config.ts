import { apiBaseUrl } from "@mantinebuilder/shared/utils";

/** Where the browser's SDK sends Messages requests: the Worker's proxy, never Anthropic. */
export function aiBaseUrl(): string {
  const base = `${apiBaseUrl(import.meta.env.VITE_API_URL)}/ai`;
  // In development the API is same-origin (`/api/ai`), but the Anthropic SDK needs an absolute
  // base URL, so resolve it against the page's origin.
  if (base.startsWith("/") && typeof window !== "undefined") {
    return new URL(base, window.location.origin).toString().replace(/\/+$/, "");
  }
  return base;
}

/** Images are resized so the longest side is at most this many pixels before they are sent. */
export const AI_IMAGE_MAX_EDGE = 1568;

/** The composer accepts this many attachments per message (the proxy takes 8 MB per request). */
export const AI_MAX_IMAGES = 5;
