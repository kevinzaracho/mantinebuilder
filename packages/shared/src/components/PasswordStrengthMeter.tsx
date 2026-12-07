/**
 * Password strength meter. Pure display: the rules live in `@mantinebuilder/shared/auth`. Apps pass
 * translated labels, the same way ColorSchemeMenu does.
 */

import { Progress, Stack, Text } from "@mantine/core";
import { useMemo } from "react";
import { evaluatePassword, type PasswordHint } from "../auth/password-strength";

export interface PasswordStrengthTranslations {
  /** Names for scores 0 (empty) to 4 (strong). */
  scores: [string, string, string, string, string];
  /** One sentence per hint. */
  hints: Record<PasswordHint, string>;
}

export interface PasswordStrengthMeterProps {
  password: string;
  translations: PasswordStrengthTranslations;
}

const SCORE_COLORS = ["gray", "red", "orange", "yellow", "teal"] as const;

export function PasswordStrengthMeter({ password, translations }: PasswordStrengthMeterProps) {
  const strength = useMemo(() => evaluatePassword(password), [password]);

  if (password.length === 0) {
    return null;
  }

  return (
    <Stack gap={4} data-testid="password-strength" aria-live="polite">
      <Progress
        value={(strength.score / 4) * 100}
        color={SCORE_COLORS[strength.score]}
        size="xs"
        aria-label={translations.scores[strength.score]}
      />
      <Text size="xs" c={SCORE_COLORS[strength.score]} fw={500}>
        {translations.scores[strength.score]}
      </Text>
      {strength.hints.length > 0 && (
        <Text size="xs" c="dimmed">
          {strength.hints.map((hint) => translations.hints[hint]).join(" ")}
        </Text>
      )}
    </Stack>
  );
}
