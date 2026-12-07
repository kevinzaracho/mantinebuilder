/** Text a person can paste into a bug report. Never includes the query string or the hash. */

export interface ErrorReportInput {
  app: string;
  error: Error;
  componentStack?: string | null;
  now?: Date;
  location?: Pick<Location, "origin" | "pathname">;
  userAgent?: string;
}

export function buildErrorReport({
  app,
  error,
  componentStack,
  now = new Date(),
  location = window.location,
  userAgent = window.navigator.userAgent,
}: ErrorReportInput): string {
  const lines = [
    `App: ${app}`,
    `Time: ${now.toISOString()}`,
    // The query string can hold an email address or a code: leave it out.
    `Page: ${location.origin}${location.pathname}`,
    `Browser: ${userAgent}`,
    "",
    `${error.name}: ${error.message}`,
  ];

  if (error.stack) {
    lines.push("", error.stack);
  }
  if (componentStack) {
    lines.push("", "Component stack:", componentStack.trim());
  }

  return lines.join("\n");
}

/** Anything can be thrown in JavaScript: make sure the screen has a real Error to show. */
export function toError(thrown: unknown): Error {
  if (thrown instanceof Error) {
    return thrown;
  }
  return new Error(typeof thrown === "string" ? thrown : "Unknown error");
}
