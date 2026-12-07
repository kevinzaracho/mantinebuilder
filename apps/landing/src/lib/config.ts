/**
 * Links and the API base for the landing page. Values come from the Vite env (see
 * vite-env.d.ts); the production hosts are the fallbacks.
 */

function withoutTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export const APP_URL = withoutTrailingSlash(
  import.meta.env.VITE_APP_URL || "https://app.example.com",
);

export const DOCS_URL = withoutTrailingSlash(
  import.meta.env.VITE_DOCS_URL || "https://docs.example.com",
);

/** API base, e.g. https://api.example.com/api. Same-origin /api in development. */
export const API_BASE = `${withoutTrailingSlash(import.meta.env.VITE_API_URL ?? "")}/api`;
