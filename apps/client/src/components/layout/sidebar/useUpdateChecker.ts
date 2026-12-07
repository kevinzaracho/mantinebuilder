import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";

interface VersionInfo {
  version: string;
  buildTime: number;
}

// Build-time constants from Vite
const CURRENT_VERSION = __APP_VERSION__;
const CURRENT_BUILD_TIME = Number(__BUILD_TIME__);

// Check every 1 minute
const VERSION_CHECK_INTERVAL_MS = 1 * 60 * 1000;

/**
 * Hook that checks if there's a new version of the app available.
 *
 * It works by fetching /version.json (generated at build time) and comparing
 * the buildTime with the one that was bundled into the current version.
 *
 * If buildTime on server > bundled buildTime → there's an update available.
 */
export function useUpdateChecker() {
  const [dismissed, setDismissed] = useState(false);

  const queryVersion = useQuery({
    queryKey: ["app-version-check"],
    queryFn: async ({ signal }): Promise<VersionInfo | null> => {
      try {
        // Add cache-busting query param to avoid browser cache
        const response = await fetch(`/version.json?t=${Date.now()}`, {
          signal,
          cache: "no-store",
        });

        if (!response.ok) {
          return null;
        }

        const data = await response.json();
        return data as VersionInfo;
      } catch {
        // Silently fail - version check is not critical
        return null;
      }
    },
    refetchInterval: VERSION_CHECK_INTERVAL_MS,
    refetchIntervalInBackground: true,
    // Refetch on window focus to detect updates quickly
    refetchOnWindowFocus: true,
    // Start checking after a short delay
    staleTime: VERSION_CHECK_INTERVAL_MS,
  });

  const serverBuildTime = queryVersion.data?.buildTime ?? 0;
  const serverVersion = queryVersion.data?.version ?? null;

  // Only show update if:
  // 1. Server build time is newer than current build time
  // 2. Versions are actually different (not just a rebuild of same version)
  // 3. User hasn't dismissed the notification
  const hasUpdate =
    serverBuildTime > CURRENT_BUILD_TIME &&
    serverVersion !== null &&
    serverVersion !== CURRENT_VERSION &&
    !dismissed;

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
  }, []);

  const applyUpdate = useCallback(() => {
    // Force reload from server, bypassing cache
    window.location.reload();
  }, []);

  return {
    hasUpdate,
    currentVersion: CURRENT_VERSION,
    newVersion: queryVersion.data?.version ?? null,
    isChecking: queryVersion.isFetching,
    dismissUpdate,
    applyUpdate,
  };
}
