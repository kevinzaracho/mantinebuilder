const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const RANDOM_LENGTH = 24;
/** Largest multiple of 36 below 256, so the modulo below is unbiased. */
const UNBIASED_LIMIT = 252;

/**
 * CUID-compatible id: "c" followed by 24 base36 characters. Passes `z.cuid()`.
 */
export function createId(): string {
  let id = "";
  while (id.length < RANDOM_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(RANDOM_LENGTH));
    for (const byte of bytes) {
      if (byte < UNBIASED_LIMIT && id.length < RANDOM_LENGTH) {
        id += ALPHABET.charAt(byte % 36);
      }
    }
  }
  return `c${id}`;
}
