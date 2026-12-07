import type { ReactNode } from "react";
import { AppErrorFallback } from "./AppErrorFallback";
import { ErrorBoundary } from "./ErrorBoundary";

/** Wraps the whole client app: any uncaught render error becomes the recovery screen. */
export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary name="app" fallback={({ error }) => <AppErrorFallback error={error} />}>
      {children}
    </ErrorBoundary>
  );
}
