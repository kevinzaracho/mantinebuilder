import { MIN_PASSWORD_LENGTH } from "@mantinebuilder/shared/auth";
import type { PasswordStrengthTranslations } from "@mantinebuilder/shared/components";

/** Message shown under a password field that the policy rejects. */
export const PASSWORD_POLICY_MESSAGE = `Use at least ${MIN_PASSWORD_LENGTH} characters and mix letters, numbers and symbols.`;

/** The admin panel is English only: labels for the shared PasswordStrengthMeter. */
export const PASSWORD_STRENGTH_TRANSLATIONS: PasswordStrengthTranslations = {
  scores: ["Enter a password", "Too weak", "Fair", "Good", "Strong"],
  hints: {
    tooShort: `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
    useLongerPassword: "A longer password (14 or more characters) is stronger.",
    mixCharacters: "Mix uppercase and lowercase letters, numbers and symbols.",
    tooCommon: "This is a very common password.",
    repetitive: "Avoid repeating the same character.",
  },
};
