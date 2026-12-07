import type { PasswordKdfAlgorithm } from "./kdf";

/**
 * Response of `POST /api/auth/prelogin` and `POST /api/admin/auth/prelogin`.
 * The same shape is returned for unknown and legacy accounts (deterministic fake salt),
 * so the endpoint cannot be used to enumerate accounts.
 */
export interface PreloginResponse {
  algorithm: PasswordKdfAlgorithm;
  iterations: number;
  /** Base64url, 22 characters. */
  salt: string;
}

/** Error code returned with HTTP 409 for accounts that still use bcrypt. */
export const PASSWORD_RESET_REQUIRED = "PASSWORD_RESET_REQUIRED";
