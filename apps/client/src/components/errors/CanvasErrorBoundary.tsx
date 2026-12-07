import type { ReactNode } from "react";
import { CanvasErrorFallback } from "./CanvasErrorFallback";
import { ErrorBoundary } from "./ErrorBoundary";

/** Wraps the editor canvas so a broken component does not blank the rest of the editor. */
export function CanvasErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary name="canvas" fallback={({ reset }) => <CanvasErrorFallback reset={reset} />}>
      {children}
    </ErrorBoundary>
  );
}
