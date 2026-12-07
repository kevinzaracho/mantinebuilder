import { PASSWORD_KDF } from "@shared/auth/kdf";
import { constantTimeEqual, hmacSha256Base64Url } from "./crypto";

/** Accounts created by this API. The password key is derived in the browser (PBKDF2). */
export const PASSWORD_ALGO = "pbkdf2c-hmac";

/** Imported accounts whose password is still a bcrypt hash. They must reset by email code. */
export const LEGACY_PASSWORD_ALGO = "bcrypt-legacy";

const FAKE_SALT_LENGTH = 22;

/** Stored form of a derived key: base64url HMAC-SHA256(PASSWORD_PEPPER, passwordKey). */
export async function hashPasswordKey(passwordKey: string, pepper: string): Promise<string> {
  return hmacSha256Base64Url(pepper, passwordKey);
}

export async function verifyPasswordKey(
  passwordKey: string,
  storedHash: string,
  pepper: string,
): Promise<boolean> {
  const computed = await hashPasswordKey(passwordKey, pepper);
  return constantTimeEqual(computed, storedHash);
}

/**
 * Deterministic salt for unknown or legacy identifiers, so `/prelogin` cannot be used to
 * enumerate accounts: base64url(HMAC-SHA256(PASSWORD_PEPPER, "salt:" + identifier))[0..22].
 */
export async function fakeSaltFor(identifier: string, pepper: string): Promise<string> {
  const mac = await hmacSha256Base64Url(pepper, `salt:${identifier}`);
  return mac.slice(0, FAKE_SALT_LENGTH);
}

export interface PreloginParams {
  algorithm: typeof PASSWORD_KDF.algorithm;
  iterations: number;
  salt: string;
}

interface PasswordFields {
  passwordAlgo: string;
  passwordSalt: string | null;
  passwordIterations: number | null;
}

/**
 * KDF parameters for `/prelogin`. Real accounts return their stored salt and iterations;
 * unknown and legacy identifiers get the same shape with a fake salt.
 */
export async function preloginParams(
  account: PasswordFields | undefined,
  identifier: string,
  pepper: string,
): Promise<PreloginParams> {
  if (
    account &&
    account.passwordAlgo === PASSWORD_ALGO &&
    account.passwordSalt &&
    account.passwordIterations
  ) {
    return {
      algorithm: PASSWORD_KDF.algorithm,
      iterations: account.passwordIterations,
      salt: account.passwordSalt,
    };
  }
  return {
    algorithm: PASSWORD_KDF.algorithm,
    iterations: PASSWORD_KDF.iterations,
    salt: await fakeSaltFor(identifier, pepper),
  };
}
