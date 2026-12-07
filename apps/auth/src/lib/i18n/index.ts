import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import HttpBackend from "i18next-http-backend";
import LanguageDetector from "i18next-browser-languagedetector";
import {
  supportedLanguages,
  type SupportedLanguage,
  languageNames,
  parseLanguage,
} from "@mantinebuilder/shared/constants";

export { supportedLanguages, type SupportedLanguage, languageNames };

void i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: "en",
    supportedLngs: supportedLanguages,
    load: "languageOnly", // Use "es" instead of "es-AR"
    debug: import.meta.env.DEV,

    ns: ["common", "auth"],
    defaultNS: "auth",

    interpolation: {
      escapeValue: false, // React already escapes
    },

    backend: {
      loadPath: "/locales/{{lng}}/{{ns}}.json",
    },

    detection: {
      order: ["localStorage", "navigator", "htmlTag"],
      caches: ["localStorage"],
      lookupLocalStorage: "i18nextLng",
    },

    react: {
      useSuspense: true,
    },
  });

export default i18n;

/**
 * Change the current language
 */
export async function changeLanguage(lng: SupportedLanguage): Promise<void> {
  await i18n.changeLanguage(lng);
  document.documentElement.lang = lng;
}

/**
 * Get the current language
 */
export function getCurrentLanguage(): SupportedLanguage {
  return parseLanguage(i18n.language);
}
