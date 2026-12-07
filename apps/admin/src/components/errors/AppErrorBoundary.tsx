import { logger } from "@mantinebuilder/shared/utils";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorFallback } from "./ErrorFallback";
import { toError } from "./error-report";

interface AppErrorBoundaryProps {
  children: ReactNode;
  homeHref?: string;
}

interface AppErrorBoundaryState {
  error: Error | null;
  componentStack: string | null;
}

/**
 * Catches any error thrown while rendering the app (including a lazy chunk that failed to load)
 * and shows a recovery screen instead of a blank page. The error is also sent to the API log.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  override state: AppErrorBoundaryState = { error: null, componentStack: null };

  static getDerivedStateFromError(thrown: unknown): Partial<AppErrorBoundaryState> {
    return { error: toError(thrown) };
  }

  override componentDidCatch(thrown: unknown, info: ErrorInfo): void {
    const error = toError(thrown);
    this.setState({ componentStack: info.componentStack ?? null });
    logger.error(error, { boundary: "app", componentStack: info.componentStack ?? undefined });
  }

  override render(): ReactNode {
    const { error, componentStack } = this.state;
    if (error) {
      return (
        <ErrorFallback
          error={error}
          componentStack={componentStack}
          homeHref={this.props.homeHref}
        />
      );
    }
    return this.props.children;
  }
}
