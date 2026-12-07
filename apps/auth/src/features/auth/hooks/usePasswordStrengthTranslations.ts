import type { PasswordStrengthTranslations } from "@mantinebuilder/shared/components";
import { MIN_PASSWORD_LENGTH } from "@mantinebuilder/shared/auth";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

/** Labels and hints for the shared PasswordStrengthMeter, in the current language. */
export function usePasswordStrengthTranslations(): PasswordStrengthTranslations {
  const { t } = useTranslation("auth");

  return useMemo(
    () => ({
      scores: [
        t("strengthEmpty"),
        t("strengthWeak"),
        t("strengthFair"),
        t("strengthGood"),
        t("strengthStrong"),
      ],
      hints: {
        tooShort: t("hintTooShort", { min: MIN_PASSWORD_LENGTH }),
        useLongerPassword: t("hintUseLongerPassword"),
        mixCharacters: t("hintMixCharacters"),
        tooCommon: t("hintTooCommon"),
        repetitive: t("hintRepetitive"),
      },
    }),
    [t],
  );
}
