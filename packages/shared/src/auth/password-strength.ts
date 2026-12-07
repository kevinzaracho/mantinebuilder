/**
 * Client-side password policy. The API only sees the derived key, so every frontend that sets
 * a password runs this rule on the plain password before it derives the key.
 */

/** Shortest password a frontend accepts. */
export const MIN_PASSWORD_LENGTH = 10;

/** Length at which a single character class is enough. */
const LONG_PASSWORD_LENGTH = 14;

/** Guessed first by attackers. Compared in lowercase. Kept short on purpose. */
const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "passw0rd",
  "1234567890",
  "qwertyuiop",
  "qwerty123456",
  "letmein123",
  "iloveyou123",
  "welcome123",
  "mantinebuilder",
  "mantinebuilder123",
  "administrator",
  "abcdefghij",
]);

export type PasswordHint =
  | "tooShort"
  | "useLongerPassword"
  | "mixCharacters"
  | "tooCommon"
  | "repetitive";

export interface PasswordStrength {
  /** 0 for an empty field, 1 (weak) to 4 (strong). Drives the meter only. */
  score: 0 | 1 | 2 | 3 | 4;
  /** Whether the password may be submitted. */
  accepted: boolean;
  /** What to fix (when not accepted) or what would make it stronger. */
  hints: PasswordHint[];
}

const CHARACTER_CLASSES = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/];

function characterClassCount(password: string): number {
  return CHARACTER_CLASSES.filter((pattern) => pattern.test(password)).length;
}

/**
 * Scores a plain password. Blocks passwords shorter than {@link MIN_PASSWORD_LENGTH}, repeated
 * single characters, common passwords, and short passwords that mix too few character types.
 */
export function evaluatePassword(password: string): PasswordStrength {
  if (password.length === 0) {
    return { score: 0, accepted: false, hints: [] };
  }

  const length = [...password].length;
  const classes = characterClassCount(password);
  const repetitive = /^(.)\1+$/u.test(password);
  const common = COMMON_PASSWORDS.has(password.toLowerCase());

  const hints: PasswordHint[] = [];
  if (length < MIN_PASSWORD_LENGTH) {
    hints.push("tooShort");
  }
  if (repetitive) {
    hints.push("repetitive");
  }
  if (common) {
    hints.push("tooCommon");
  }
  if (classes < 3 && length < LONG_PASSWORD_LENGTH) {
    hints.push("useLongerPassword");
  }
  if (classes < 3) {
    hints.push("mixCharacters");
  }

  // A 10-character password with two character types is too guessable: it needs three types or
  // 14 characters. Blocked passwords sit at score 1 whatever their length.
  const accepted =
    length >= MIN_PASSWORD_LENGTH &&
    !repetitive &&
    !common &&
    (classes >= 3 || length >= LONG_PASSWORD_LENGTH);

  let points = 0;
  if (length >= MIN_PASSWORD_LENGTH) points += 1;
  if (length >= LONG_PASSWORD_LENGTH) points += 1;
  if (classes >= 3) points += 1;
  if (length >= 20) points += 1;

  const score = accepted ? Math.max(2, Math.min(4, points)) : 1;
  return { score: score as PasswordStrength["score"], accepted, hints };
}
