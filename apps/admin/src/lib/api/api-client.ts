/**
 * API Client - Re-export from @mantinebuilder/shared with app-specific initialization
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
  type ApiClientOptions,
  type ApiClientConfig,
} from "@mantinebuilder/shared";

// Initialize with app's API URL
const API_BASE_URL = apiBaseUrl(import.meta.env.VITE_API_URL);
initApiClient({ baseUrl: API_BASE_URL });

export {
  ApiClientError,
  apiClient,
  apiGet,
  apiPost,
  apiPut,
  apiPatch,
  apiDelete,
  buildQueryString,
  type ApiClientOptions,
  type ApiClientConfig,
};
