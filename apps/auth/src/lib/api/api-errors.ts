/**
 * API Error handling utilities
 */

import { PASSWORD_RESET_REQUIRED } from "@mantinebuilder/shared/auth";

export {
  type ApiError,
  type ApiSuccess,
  type ApiResponse,
  isApiError,
  getErrorMessage,
} from "@mantinebuilder/shared";

/**
 * Whether an API failure says the account still has a legacy password and must be reset with an
 * emailed code. Accepts a thrown `ApiClientError` (HTTP 409 with `code`) or a response body
 * returned with `returnError`.
 */
export function isPasswordResetRequired(failure: unknown): boolean {
  return (
    typeof failure === "object" &&
    failure !== null &&
    "code" in failure &&
    failure.code === PASSWORD_RESET_REQUIRED
  );
}
