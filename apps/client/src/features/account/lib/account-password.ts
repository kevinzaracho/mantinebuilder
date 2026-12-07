import { apiPost, ApiClientError } from "@lib/api";
import {
  deriveSignInPasswordKey,
  PASSWORD_RESET_REQUIRED,
  type PreloginResponse,
} from "@mantinebuilder/shared/auth";

/**
 * Account actions prove the current password the same way sign-in does: `/auth/prelogin` returns
 * the salt, the key is derived in the browser, and only the key is sent. The identifier is the
 * signed-in user's email, which always resolves.
 */
export async function deriveCurrentPasswordKey(
  identifier: string | undefined,
  password: string,
): Promise<string> {
  if (!identifier) {
    throw new Error("Your session is still loading. Try again in a moment.");
  }
  const prelogin = await apiPost<PreloginResponse>("/auth/prelogin", { identifier });
  return deriveSignInPasswordKey(password, prelogin);
}

/** Legacy (bcrypt) accounts must reset their password with an emailed code before any change. */
export function isPasswordResetRequired(error: unknown): boolean {
  return error instanceof ApiClientError && error.code === PASSWORD_RESET_REQUIRED;
}
