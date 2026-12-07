/**
 * Frontend Logger
 *
 * Sends error logs to the backend for persistence and monitoring.
 * Must be initialized with initLogger() before use.
 *
 * @example
 * // In app initialization:
 * initLogger({ source: 'client', apiUrl: apiBaseUrl(import.meta.env.VITE_API_URL) });
 *
 * // Then use anywhere:
 * logger.error('Something went wrong', { context: 'here' });
 */

type LogLevel = "error" | "warn" | "info";
type AppSource = "client" | "auth" | "landing" | "preview" | "admin";

interface LoggerConfig {
  /** Which app is sending logs */
  source: AppSource;
  /** API base URL (e.g., import.meta.env.VITE_API_URL) */
  apiUrl: string;
  /** Whether to also log to console (default: true in DEV) */
  consoleOutput?: boolean;
}

interface LogPayload {
  message: string;
  stack?: string;
  source: AppSource;
  level: LogLevel;
  context?: Record<string, unknown>;
  url?: string;
  fingerprint?: string;
}

let config: LoggerConfig | null = null;

/**
 * Initialize the logger with app-specific configuration.
 * Must be called once during app startup.
 */
export function initLogger(options: LoggerConfig): void {
  config = {
    ...options,
    // Default to true in development (caller should pass import.meta.env.DEV)
    consoleOutput: options.consoleOutput ?? true,
  };
}

/**
 * Generate a simple fingerprint for error grouping.
 * Uses message + first stack frame for uniqueness.
 */
function generateFingerprint(message: string, stack?: string): string {
  const firstFrame = stack?.split("\n")[1]?.trim() ?? "";
  const combined = `${message}|${firstFrame}`;
  // Simple hash
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash.toString(16);
}

/**
 * Send a log to the backend.
 * Fire-and-forget - errors are logged to console but don't throw.
 */
async function sendLog(payload: LogPayload): Promise<void> {
  if (!config) {
    console.warn("[logger] Not initialized. Call initLogger() first.");
    return;
  }

  // Console output in dev
  if (config.consoleOutput) {
    const prefix = `[${payload.source}/${payload.level}]`;
    const args = [prefix, payload.message];
    if (payload.context) args.push(payload.context as unknown as string);

    if (payload.level === "error") {
      console.error(...args);
    } else if (payload.level === "warn") {
      console.warn(...args);
    } else {
      console.info(...args);
    }
  }

  // Send to backend
  try {
    await fetch(`${config.apiUrl}/log/error`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include", // Include cookies for session tracking
      body: JSON.stringify(payload),
    });
  } catch {
    // Silently fail - we don't want logging failures to break the app
    if (config.consoleOutput) {
      console.warn("[logger] Failed to send log to backend");
    }
  }
}

/**
 * Log an error to the backend.
 */
function logError(messageOrError: string | Error, context?: Record<string, unknown>): void {
  const message = messageOrError instanceof Error ? messageOrError.message : messageOrError;
  const stack = messageOrError instanceof Error ? messageOrError.stack : undefined;

  void sendLog({
    message,
    stack,
    source: config?.source ?? "client",
    level: "error",
    context,
    url: typeof window !== "undefined" ? window.location.href : undefined,
    fingerprint: generateFingerprint(message, stack),
  });
}

/**
 * Log a warning to the backend.
 */
function logWarn(message: string, context?: Record<string, unknown>): void {
  void sendLog({
    message,
    source: config?.source ?? "client",
    level: "warn",
    context,
    url: typeof window !== "undefined" ? window.location.href : undefined,
  });
}

/**
 * Log info to the backend.
 */
function logInfo(message: string, context?: Record<string, unknown>): void {
  void sendLog({
    message,
    source: config?.source ?? "client",
    level: "info",
    context,
    url: typeof window !== "undefined" ? window.location.href : undefined,
  });
}

/**
 * Frontend logger instance.
 * Must call initLogger() before using.
 */
export const logger = {
  error: logError,
  warn: logWarn,
  info: logInfo,
};
