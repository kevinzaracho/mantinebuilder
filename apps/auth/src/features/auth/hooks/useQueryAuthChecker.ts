import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiGet, ApiClientError } from "@lib/api/api-client";
import { AUTH_CHECK_INTERVAL_MS } from "@mantinebuilder/shared";

/**
 * Auth check result types:
 * - "authenticated": User is logged in
 * - "unauthenticated": Server responded with 401/403 (needs login)
 * - "network-error": Network/connection error (server unreachable)
 */
export type AuthCheckResult = "authenticated" | "unauthenticated" | "network-error";

export function useQueryAuthChecker() {
  const queryAuthChecker = useQuery({
    queryKey: ["auth", "checker"],
    queryFn: async ({ signal }): Promise<AuthCheckResult> => {
      try {
        await apiGet("/auth/check", { signal });
        return "authenticated";
      } catch (error) {
        // Check if it's an API error with status code
        if (error instanceof ApiClientError) {
          // 401/403 means user is not authenticated
          if (error.status === 401 || error.status === 403) {
            return "unauthenticated";
          }
          // Other HTTP errors (500, etc.) - treat as network issue
          return "network-error";
        }
        // Network errors, timeouts, etc.
        return "network-error";
      }
    },
    refetchInterval: AUTH_CHECK_INTERVAL_MS,
    placeholderData: keepPreviousData,
    // Don't retry on auth errors, but do retry on network errors
    retry: (failureCount, error) => {
      if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) {
        return false;
      }
      return failureCount < 3;
    },
  });

  return { queryAuthChecker };
}
