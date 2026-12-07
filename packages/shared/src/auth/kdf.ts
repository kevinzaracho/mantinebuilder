import { base64UrlDecode, base64UrlEncode } from "./encoding";

/**
 * Client-side password key derivation.
 *
 * The browser runs the slow KDF and sends only the derived key. The server stores a
 * peppered HMAC of that key (see apps/server/src/lib/passwords.ts), so the Worker never
 * has to run PBKDF2 within the free-plan CPU budget.
 */
export const PASSWORD_KDF = {
  algorithm: "pbkdf2-sha256",
  iterations: 600_000,
} as const;

export type PasswordKdfAlgorithm = typeof PASSWORD_KDF.algorithm;

/** Bytes of random salt. Encodes to 22 base64url characters. */
export const PASSWORD_SALT_BYTES = 16;

/** Bytes of derived key. Encodes to 43 base64url characters. */
export const PASSWORD_KEY_BYTES = 32;

/** Random 16-byte salt, base64url encoded. */
export function generateSalt(): string {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(PASSWORD_SALT_BYTES)));
}

/**
 * PBKDF2-HMAC-SHA256 over raw bytes. Exposed for test vectors; app code should use
 * {@link derivePasswordKey}.
 */
export async function derivePbkdf2Sha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  keyBytes: number = PASSWORD_KEY_BYTES,
): Promise<Uint8Array> {
  // Copies give the Web Crypto calls ArrayBuffer-backed views (TS 7 rejects ArrayBufferLike).
  const baseKey = await crypto.subtle.importKey("raw", new Uint8Array(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new Uint8Array(salt), iterations },
    baseKey,
    keyBytes * 8,
  );
  return new Uint8Array(bits);
}

/**
 * Derives the password key sent to the API.
 *
 * The password is NFKC-normalized first so that visually identical Unicode input
 * produces the same key on every platform.
 *
 * @param password Plain password typed by the user.
 * @param salt Base64url salt from `/prelogin` or {@link generateSalt}.
 * @param iterations PBKDF2 iteration count (from `/prelogin` or {@link PASSWORD_KDF}).
 * @returns Base64url derived key (43 characters).
 */
export async function derivePasswordKey(
  password: string,
  salt: string,
  iterations: number,
): Promise<string> {
  const passwordBytes = new TextEncoder().encode(password.normalize("NFKC"));
  const derived = await derivePbkdf2Sha256(
    passwordBytes,
    base64UrlDecode(salt),
    iterations,
    PASSWORD_KEY_BYTES,
  );
  return base64UrlEncode(derived);
}
