import { derivePasswordKey, generateSalt, PASSWORD_KDF } from "./kdf";
import type { PreloginResponse } from "./protocol";

/** The three fields the API stores for a password that is being set (sign-up, reset, change). */
export interface PasswordSetupFields {
  passwordKey: string;
  passwordSalt: string;
  passwordIterations: number;
}

/**
 * Derives the fields for a new password: a fresh random salt and the current iteration count.
 * Takes about half a second on a laptop, so show a "Securing your password" state while it runs.
 */
export async function derivePasswordSetup(password: string): Promise<PasswordSetupFields> {
  const passwordSalt = generateSalt();
  const passwordIterations = PASSWORD_KDF.iterations;
  const passwordKey = await derivePasswordKey(password, passwordSalt, passwordIterations);
  return { passwordKey, passwordSalt, passwordIterations };
}

/**
 * Derives the key for an existing password (sign-in, or proving the current password before a
 * change). The salt and iterations come from `/prelogin`, never from the client.
 */
export async function deriveSignInPasswordKey(
  password: string,
  prelogin: PreloginResponse,
): Promise<string> {
  if (prelogin.algorithm !== PASSWORD_KDF.algorithm) {
    throw new Error(`Unsupported password KDF: ${prelogin.algorithm}`);
  }
  return derivePasswordKey(password, prelogin.salt, prelogin.iterations);
}
