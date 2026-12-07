import { useTranslation } from "react-i18next";
import {
  LanguageSelector as SharedLanguageSelector,
  type LanguageSelectorProps as SharedProps,
} from "@mantinebuilder/shared/components";
import { changeLanguage, getCurrentLanguage, type SupportedLanguage } from "@lib/i18n";

type LanguageSelectorProps = Pick<SharedProps, "variant">;

/**
 * Component to select the app language.
 * Wraps the shared component with app-specific i18n logic.
 */
export function LanguageSelector({ variant = "icon" }: LanguageSelectorProps) {
  const { t } = useTranslation("common");
  const currentLanguage = getCurrentLanguage();

  const handleLanguageChange = (lng: SupportedLanguage) => {
    void changeLanguage(lng);
  };

  return (
    <SharedLanguageSelector
      variant={variant}
      currentLanguage={currentLanguage}
      onLanguageChange={handleLanguageChange}
      translations={{ language: t("language") }}
    />
  );
}
