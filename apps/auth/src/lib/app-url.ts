/**
 * URL of the main app (the editor), which this app sends people to after they sign in.
 *
 * `VITE_APP_URL` is the source of truth: `https://app.mantinebuilder.test:5200` in development, the
 * production origin in a deploy. When it is not set the origin is derived from the current host
 * (`auth.example.com` -> `app.example.com`), and only for hosts that do not follow that naming
 * is {@link LAST_RESORT_APP_URL} used.
 */

/** Used only when neither `VITE_APP_URL` nor the current host tell us where the app lives. */
const LAST_RESORT_APP_URL = "https://app.example.com";

interface LocationParts {
  protocol: string;
  hostname: string;
  port: string;
}

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

/** Resolves the main app origin from the configured value and the current location. */
export function resolveAppUrl(configured: string | undefined, location: LocationParts): string {
  const fromEnv = configured?.trim();
  if (fromEnv) {
    return stripTrailingSlashes(fromEnv);
  }

  if (location.hostname.startsWith("auth.")) {
    const sibling = `app.${location.hostname.slice("auth.".length)}`;
    const port = location.port ? `:${location.port}` : "";
    return `${location.protocol}//${sibling}${port}`;
  }

  return LAST_RESORT_APP_URL;
}

/** Main app origin for the page that is open now. */
export function getAppUrl(): string {
  return resolveAppUrl(import.meta.env.VITE_APP_URL, window.location);
}

/**
 * Turns the `redirect` query parameter into the URL to open after signing in.
 *
 * Only paths of the main app and absolute URLs on its own origin are honoured. Anything else
 * (another site, a protocol-relative `//host` URL, a `javascript:` URL) falls back to the app
 * root, so the sign-in page cannot be used as an open redirect.
 */
export function resolveRedirectUrl(redirect: string | null | undefined, appUrl: string): string {
  if (!redirect) {
    return appUrl;
  }

  if (redirect.startsWith("/") && !redirect.startsWith("//") && !redirect.startsWith("/\\")) {
    return `${appUrl}${redirect}`;
  }

  try {
    const target = new URL(redirect);
    if (target.origin === new URL(appUrl).origin) {
      return target.toString();
    }
  } catch {
    // Not a URL: ignore it.
  }

  return appUrl;
}
