/**
 * API Client - Configurable fetch wrapper for API calls
 *
 * Provides:
 * - Automatic base URL injection
 * - Credentials handling for cookies
 * - Consistent error handling
 * - Type-safe responses
 *
 * Note: Requires initialization with createApiClient() before use.
 */

import { isApiError, getErrorMessage, type ApiError } from "../types/api";

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: Record<string, unknown>,
    /** Machine-readable code from the response body, e.g. PASSWORD_RESET_REQUIRED. */
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export interface ApiClientOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /**
   * If true, don't throw on error responses - return the error object instead
   */
  returnError?: boolean;
}

export interface ApiClientConfig {
  /** Base URL for API requests */
  baseUrl: string;
}

// Module-level configuration
let config: ApiClientConfig | null = null;

/**
 * Initialize the API client with configuration.
 * Must be called before making any API requests.
 *
 * @example
 * // In your app's entry point
 * import { initApiClient } from "@mantinebuilder/shared";
 * initApiClient({ baseUrl: apiBaseUrl(import.meta.env.VITE_API_URL) });
 */
export function initApiClient(options: ApiClientConfig): void {
  config = options;
}

/**
 * Get the current API base URL
 * Throws if not initialized
 */
function getBaseUrl(): string {
  if (!config) {
    throw new Error("API client not initialized. Call initApiClient() first.");
  }
  return config.baseUrl;
}

/**
 * Make an API request with automatic JSON handling and error management
 *
 * @example
 * // GET request
 * const projects = await apiClient<ProjectListItem[]>("/projects/list");
 *
 * @example
 * // POST request with body
 * const result = await apiClient<CreateProjectResponse>("/projects/new", {
 *   method: "POST",
 *   body: { name: "My Project" }
 * });
 *
 * @example
 * // With abort signal
 * const result = await apiClient<ProjectDetails>("/projects/details", {
 *   signal: abortController.signal
 * });
 */
export async function apiClient<T>(path: string, options: ApiClientOptions = {}): Promise<T> {
  const { body, returnError, ...fetchOptions } = options;

  const url = `${getBaseUrl()}${path}`;

  // Headers normalizes every accepted shape (record, tuple array, Headers instance). Spreading
  // a Headers instance would drop its entries. Caller-provided headers win over the JSON default.
  const headers = new Headers(fetchOptions.headers);
  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...fetchOptions,
    headers,
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // 204 No Content (e.g. DELETE endpoints) has no body to parse.
  if (response.status === 204) {
    return undefined as T;
  }

  const json = await response.json();

  if (!response.ok || isApiError(json)) {
    if (returnError) {
      return json as T;
    }

    const errorMessage = getErrorMessage(json);
    const apiError = json as ApiError;

    const code = (json as { code?: unknown }).code;
    throw new ApiClientError(
      errorMessage,
      response.status,
      apiError.details,
      typeof code === "string" ? code : undefined,
    );
  }

  return json as T;
}

/**
 * GET request helper
 */
export function apiGet<T>(
  path: string,
  options?: Omit<ApiClientOptions, "method" | "body">,
): Promise<T> {
  return apiClient<T>(path, { ...options, method: "GET" });
}

/**
 * POST request helper
 */
export function apiPost<T>(
  path: string,
  body?: unknown,
  options?: Omit<ApiClientOptions, "method" | "body">,
): Promise<T> {
  return apiClient<T>(path, { ...options, method: "POST", body });
}

/**
 * PUT request helper
 */
export function apiPut<T>(
  path: string,
  body?: unknown,
  options?: Omit<ApiClientOptions, "method" | "body">,
): Promise<T> {
  return apiClient<T>(path, { ...options, method: "PUT", body });
}

/**
 * PATCH request helper
 */
export function apiPatch<T>(
  path: string,
  body?: unknown,
  options?: Omit<ApiClientOptions, "method" | "body">,
): Promise<T> {
  return apiClient<T>(path, { ...options, method: "PATCH", body });
}

/**
 * DELETE request helper
 */
export function apiDelete<T = void>(
  path: string,
  body?: unknown,
  options?: Omit<ApiClientOptions, "method" | "body">,
): Promise<T> {
  return apiClient<T>(path, { ...options, method: "DELETE", body });
}

/**
 * Build query string from params object
 *
 * @example
 * buildQueryString({ projectId: "123", page: 1 })
 * // Returns "?projectId=123&page=1"
 */
export function buildQueryString(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      searchParams.set(key, String(value));
    }
  }

  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : "";
}

/**
 * Upload FormData (for file uploads)
 *
 * @example
 * const formData = new FormData();
 * formData.append("avatar", file);
 * await apiUpload<{ url: string }>("/user/avatar", formData);
 */
export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options?: Omit<RequestInit, "method" | "body" | "headers">,
): Promise<T> {
  const url = `${getBaseUrl()}${path}`;

  const response = await fetch(url, {
    ...options,
    method: "POST",
    credentials: "include",
    body: formData,
    // Don't set Content-Type - browser will set it with boundary
  });

  const json = await response.json();

  if (!response.ok || isApiError(json)) {
    const errorMessage = getErrorMessage(json);
    throw new ApiClientError(errorMessage, response.status);
  }

  return json as T;
}
