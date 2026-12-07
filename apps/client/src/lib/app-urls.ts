/**
 * Links to the sibling apps. Set VITE_AUTH_URL and VITE_LANDING_URL per environment (dev values
 * sit on the *.mantinebuilder.test hosts). The production hosts are only the last-resort fallback.
 */

function withoutTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export const AUTH_APP_URL = withoutTrailingSlash(
  import.meta.env.VITE_AUTH_URL || "https://auth.example.com",
);

export const LANDING_APP_URL = withoutTrailingSlash(
  import.meta.env.VITE_LANDING_URL || "https://example.com",
);
