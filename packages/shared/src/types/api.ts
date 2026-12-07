/**
 * API Error response format
 */
export interface ApiError {
  error: true;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * API Success response format
 */
export interface ApiSuccess<T = unknown> {
  error?: false;
  data?: T;
  [key: string]: unknown;
}

/**
 * API Response union type
 */
export type ApiResponse<T = unknown> = ApiSuccess<T> | ApiError;

/**
 * Type guard for API error responses
 */
export function isApiError(response: unknown): response is ApiError {
  return (
    typeof response === "object" &&
    response !== null &&
    "error" in response &&
    (response as ApiError).error === true
  );
}

/**
 * Extract error message from various error types
 */
export function getErrorMessage(error: unknown): string {
  // Handle API error format
  if (isApiError(error)) {
    return error.message;
  }

  // Handle standard Error objects
  if (error instanceof Error) {
    return error.message;
  }

  // Handle Response objects (from fetch)
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }

  return "An unknown error occurred";
}
