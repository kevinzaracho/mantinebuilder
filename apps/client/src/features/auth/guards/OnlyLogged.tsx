import { AUTH_APP_URL } from "@lib/app-urls";
import { ReactNode, useEffect } from "react";
import { useLocation } from "react-router";
import { SimpleFallback } from "@components/common/loader/SimpleFallback";
import { useQueryAuthChecker } from "../hooks/useQueryAuthChecker";
import { useGuestMode } from "../hooks/useGuestMode";

// Get auth app URL from environment
const authUrl = AUTH_APP_URL;

export function OnlyLogged({ children }: { children?: ReactNode }) {
  const { queryAuthChecker } = useQueryAuthChecker();
  const { isGuestMode } = useGuestMode();
  const location = useLocation();

  // Redirect to external auth app when unauthenticated
  useEffect(() => {
    if (queryAuthChecker.data === "unauthenticated" && !isGuestMode) {
      const currentPath = location.pathname + location.search;
      const redirectParam =
        currentPath !== "/" ? `?redirect=${encodeURIComponent(currentPath)}` : "";
      window.location.href = `${authUrl}${redirectParam}`;
    }
  }, [queryAuthChecker.data, isGuestMode, location.pathname, location.search]);

  if (queryAuthChecker.isPending) return <SimpleFallback />;

  // On query error, allow access - connection indicator will show in sidebar
  if (queryAuthChecker.isError) {
    return <>{children}</>;
  }

  const authResult = queryAuthChecker.data;

  // Network error - allow access, connection indicator will show in sidebar
  // User can continue working offline and save when connection is restored
  if (authResult === "network-error") {
    return <>{children}</>;
  }

  // Guest mode - allow access with local storage
  if (isGuestMode) {
    return <>{children}</>;
  }

  // Not authenticated and not guest - show loading while redirecting to auth app
  if (authResult === "unauthenticated") {
    return <SimpleFallback />;
  }

  // Authenticated
  return <>{children}</>;
}
