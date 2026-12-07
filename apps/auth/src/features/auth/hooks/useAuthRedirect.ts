import { useSearchParams } from "react-router";
import { getAppUrl, resolveRedirectUrl } from "@lib/app-url";

/**
 * Hook to manage redirect parameter across auth pages
 *
 * Usage:
 * - getRedirectParam() - returns the redirect value or undefined
 * - getAuthPath(path) - returns path with redirect preserved (e.g., "/auth/login?redirect=/project/123")
 * - getRedirectUrl() - returns the URL to redirect to after successful auth (defaults to the app URL)
 */
export function useAuthRedirect() {
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect");

  /**
   * Get the current redirect parameter value
   */
  const getRedirectParam = (): string | undefined => {
    return redirect ?? undefined;
  };

  /**
   * Build an auth path preserving the redirect parameter
   * @param path - The auth path (e.g., "/auth/login", "/auth/new")
   * @returns Path with redirect preserved if present
   */
  const getAuthPath = (path: string): string => {
    if (!redirect) return path;
    const separator = path.includes("?") ? "&" : "?";
    return `${path}${separator}redirect=${encodeURIComponent(redirect)}`;
  };

  /**
   * Get the URL to redirect to after successful authentication
   * @returns The redirect URL or main app URL as default
   */
  const getRedirectUrl = (): string => resolveRedirectUrl(redirect, getAppUrl());

  return {
    getRedirectParam,
    getAuthPath,
    getRedirectUrl,
  };
}
