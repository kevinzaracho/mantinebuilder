/**
 * API Client - Re-export from @mantinebuilder/shared with app-specific initialization
 *
 * This module initializes the shared API client with the app's configuration
 * and re-exports all functions for backwards compatibility.
 */

import { apiBaseUrl } from "@mantinebuilder/shared/utils";
import {
  initApiClient,
  ApiClientError,
  apiClient,
  apiGet,
  apiPost,
  apiPut,
  apiPatch,
  apiDelete,
  buildQueryString,
  apiUpload,
  type ApiClientOptions,
  type ApiClientConfig,
} from "@mantinebuilder/shared";

// Initialize with app's API URL
const API_BASE_URL = apiBaseUrl(import.meta.env.VITE_API_URL);
initApiClient({ baseUrl: API_BASE_URL });

// Re-export everything for backwards compatibility
export {
  ApiClientError,
  apiClient,
  apiGet,
  apiPost,
  apiPut,
  apiPatch,
  apiDelete,
  buildQueryString,
  apiUpload,
  type ApiClientOptions,
  type ApiClientConfig,
};
