import { derivePasswordKey, generateSalt } from "@shared/auth/kdf";
import type { TestClient } from "./client";

/** Low count keeps tests fast. The API accepts any count from 10 000 up. */
export const TEST_KDF_ITERATIONS = 10_000;

export const TEST_PASSWORD = "Secreto!1";

export interface PasswordFields {
  passwordKey: string;
  passwordSalt: string;
  passwordIterations: number;
}

/** Sign-up fields for a password: fresh salt, derived key, iteration count. */
export async function passwordFields(password: string = TEST_PASSWORD): Promise<PasswordFields> {
  const salt = generateSalt();
  return {
    passwordKey: await derivePasswordKey(password, salt, TEST_KDF_ITERATIONS),
    passwordSalt: salt,
    passwordIterations: TEST_KDF_ITERATIONS,
  };
}

/**
 * Reads the newest captured email for `email` from the dev endpoint and returns the first
 * 6-digit code in its text. Throws when no email with a code exists.
 */
export async function codeSentTo(client: TestClient, email: string): Promise<string> {
  const response = await client.get(`/api/dev/emails?to=${encodeURIComponent(email)}`);
  const emails = await client.json<{ text: string }[]>(response);
  for (const message of emails) {
    const match = /\b(\d{6})\b/.exec(message.text);
    if (match?.[1]) {
      return match[1];
    }
  }
  throw new Error(`No verification code captured for ${email}`);
}
