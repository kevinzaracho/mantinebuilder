import { apiBaseUrl } from "@mantinebuilder/shared/utils";
import { ApiClientError } from "@lib/api/api-client";
import { isApiError } from "@shared/types";

/**
 * DELETE for the sharing routes that answer 204 with no body. The shared apiClient parses every
 * response as JSON, which fails on an empty 204, so these calls use fetch directly. Error
 * responses still become ApiClientError with the server message, like every other call.
 */
export async function apiDeleteNoContent(path: string): Promise<void> {
  const response = await fetch(apiBaseUrl(import.meta.env.VITE_API_URL) + path, {
    method: "DELETE",
    credentials: "include",
  });
  if (response.ok) {
    return;
  }

  const json: unknown = await response.json().catch(() => null);
  const message = isApiError(json) ? json.message : `Request failed with status ${response.status}`;
  throw new ApiClientError(message, response.status);
}
