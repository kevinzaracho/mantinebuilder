import { base64UrlEncode } from "@shared/auth/encoding";

const encoder = new TextEncoder();

/** Base64url SHA-256 of a UTF-8 string. Used to store session tokens without the raw value. */
export async function sha256Base64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return base64UrlEncode(new Uint8Array(digest));
}

/** Raw HMAC-SHA256 of a message under a string secret (Web Crypto, Workers and Node 24). */
export async function hmacSha256(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return new Uint8Array(signature);
}

export async function hmacSha256Base64Url(secret: string, message: string): Promise<string> {
  return base64UrlEncode(await hmacSha256(secret, message));
}

/** Random token: `bytes` of CSPRNG output, base64url encoded. */
export function randomToken(bytes: number = 32): string {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(bytes)));
}

/**
 * Random decimal verification code (for example 6 digits). Rejection sampling avoids modulo
 * bias: bytes at or above 250 are discarded because 250 is the largest multiple of 10 below 256.
 */
export function randomDigits(length: number = 6): string {
  let digits = "";
  while (digits.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    for (const byte of bytes) {
      if (byte < 250 && digits.length < length) {
        digits += String(byte % 10);
      }
    }
  }
  return digits;
}

/**
 * Constant-time string comparison. `crypto.subtle.timingSafeEqual` is Workers-only, so the
 * comparison is done here. Length is not secret for the fixed-length values compared.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return difference === 0;
}
