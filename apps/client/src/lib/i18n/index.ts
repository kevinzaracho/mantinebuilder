import dayjs from "dayjs";
import "dayjs/locale/es";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import HttpBackend from "i18next-http-backend";
import LanguageDetector from "i18next-browser-languagedetector";
import { apiPut } from "@lib/api";
import { queryClient } from "@providers/query/client";
import {
  supportedLanguages,
  type SupportedLanguage,
  languageNames,
  parseLanguage,
} from "@mantinebuilder/shared/constants";

export { supportedLanguages, type SupportedLanguage, languageNames, parseLanguage };

void i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: "en",
    supportedLngs: supportedLanguages,
    load: "languageOnly", // Use "es" instead of "es-AR"
    debug: false,

    ns: [
      "common",
      "auth",
      "sidebar",
      "account",
      "projects",
      "editor",
      "themeEditor",
      "start",
      "pages",
      "sharing",
      "ai",
      "export",
      "collab",
      "plans",
    ],
    defaultNS: "common",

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

// The document language follows the UI language from the first render, so helpers that read it
// (relative dates, for example) are right before any component re-renders.
i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  // dayjs formats (relative times, "LLL" dates) follow the same language.
  dayjs.locale(language.startsWith("es") ? "es" : "en");
});

export default i18n;

/**
 * Change the current language and persist it
 * If saveToServer is true, will also save to user's DB record
 */
export async function changeLanguage(lng: SupportedLanguage, saveToServer = false): Promise<void> {
  await i18n.changeLanguage(lng);
  document.documentElement.lang = lng;

  if (saveToServer) {
    try {
      await apiPut("/user/locale", { locale: lng });
      // Invalidate session query to sync the new locale and prevent resync from old value
      void queryClient.invalidateQueries({ queryKey: ["session-user"] });
    } catch (error) {
      console.error("[i18n] Failed to save language preference to server:", error);
    }
  }
}

/**
 * Get the current language
 */
export function getCurrentLanguage(): SupportedLanguage {
  return parseLanguage(i18n.language);
}
