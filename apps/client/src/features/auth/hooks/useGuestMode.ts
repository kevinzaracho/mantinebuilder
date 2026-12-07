import { useCallback, useEffect, useMemo } from "react";
import { useQueryAuthChecker } from "./useQueryAuthChecker";

const GUEST_MODE_KEY = "mantinebuilder:guest-mode";
const GUEST_VISITED_KEY = "mantinebuilder:guest-visited";

/**
 * Check URL for guest param and persist to localStorage.
 * This is needed because localStorage doesn't share between subdomains,
 * so auth app passes ?guest=true when redirecting here.
 */
function checkAndPersistGuestFromUrl(): void {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (params.get("guest") === "true") {
    localStorage.setItem(GUEST_MODE_KEY, "true");
    localStorage.setItem(GUEST_VISITED_KEY, "true");
    // Clean up URL without reloading
    params.delete("guest");
    const newUrl = params.toString()
      ? `${window.location.pathname}?${params.toString()}`
      : window.location.pathname;
    window.history.replaceState({}, "", newUrl);
  }
}

// Run immediately on module load to catch the param before React renders
checkAndPersistGuestFromUrl();

/**
 * Check if user has explicitly chosen guest mode
 */
function hasChosenGuestMode(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(GUEST_MODE_KEY) === "true";
}

/**
 * Check if user has visited before (to show welcome screen or not)
 */
function hasVisitedBefore(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(GUEST_VISITED_KEY) === "true";
}

/**
 * Mark that user has visited
 */
function markVisited(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(GUEST_VISITED_KEY, "true");
}

/**
 * Hook for managing guest mode state.
 *
 * A user is in guest mode when:
 * - They are not authenticated (unauthenticated or network-error)
 * - They have explicitly chosen to continue as guest OR have local data
 *
 * This allows users to use the app without logging in, with all data
 * stored locally in IndexedDB.
 */
export function useGuestMode() {
  const { queryAuthChecker } = useQueryAuthChecker();

  const isAuthenticated = queryAuthChecker.data === "authenticated";
  const isUnauthenticated = queryAuthChecker.data === "unauthenticated";
  const isNetworkError = queryAuthChecker.data === "network-error";
  const isLoading = queryAuthChecker.isPending;

  // Clear guest mode flag when user is authenticated
  // (user logged in, so they're no longer a guest)
  useEffect(() => {
    if (isAuthenticated && hasChosenGuestMode()) {
      localStorage.removeItem(GUEST_MODE_KEY);
    }
  }, [isAuthenticated]);

  // User is in guest mode if not authenticated and has chosen guest mode
  // or if there's a network error (allow offline usage)
  const isGuestMode = useMemo(() => {
    if (isAuthenticated) return false;
    if (isNetworkError) return true; // Allow offline usage
    if (isUnauthenticated && hasChosenGuestMode()) return true;
    return false;
  }, [isAuthenticated, isUnauthenticated, isNetworkError]);

  // Check if user needs to choose between login and guest mode
  const needsAuthChoice = useMemo(() => {
    if (isLoading) return false;
    if (isAuthenticated) return false;
    if (isNetworkError) return false; // Don't show choice on network error
    if (hasChosenGuestMode()) return false;
    return isUnauthenticated;
  }, [isLoading, isAuthenticated, isUnauthenticated, isNetworkError]);

  // Enable guest mode
  const enableGuestMode = useCallback(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(GUEST_MODE_KEY, "true");
    markVisited();
    // Navigate to home - the OnlyGuest guard will handle the redirect
    window.location.href = "/";
  }, []);

  // Disable guest mode (when user logs in)
  const disableGuestMode = useCallback(() => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(GUEST_MODE_KEY);
  }, []);

  // Clear all guest data (for cleanup after migration or logout)
  const clearGuestData = useCallback(() => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(GUEST_MODE_KEY);
    localStorage.removeItem(GUEST_VISITED_KEY);
  }, []);

  return {
    isGuestMode,
    isAuthenticated,
    isLoading,
    needsAuthChoice,
    hasVisitedBefore: hasVisitedBefore(),
    enableGuestMode,
    disableGuestMode,
    clearGuestData,
  };
}
