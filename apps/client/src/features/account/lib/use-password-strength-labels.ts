import type { PasswordStrengthTranslations } from "@mantinebuilder/shared/components";
import { useTranslation } from "react-i18next";

/** Labels for the shared PasswordStrengthMeter, from the `account` namespace. */
export function usePasswordStrengthLabels(): PasswordStrengthTranslations {
  const { t } = useTranslation("account");
  return {
    scores: [
      t("strength.empty"),
      t("strength.weak"),
      t("strength.fair"),
      t("strength.good"),
      t("strength.strong"),
    ],
    hints: {
      tooShort: t("strength.hints.tooShort"),
      useLongerPassword: t("strength.hints.useLongerPassword"),
      mixCharacters: t("strength.hints.mixCharacters"),
      tooCommon: t("strength.hints.tooCommon"),
      repetitive: t("strength.hints.repetitive"),
    },
  };
}
