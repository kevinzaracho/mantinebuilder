/**
 * Shared i18n constants
 *
 * These constants are shared across all frontend apps.
 * Each app still initializes i18next independently with its own
 * namespaces and configuration.
 */

export const supportedLanguages = ["en", "es"] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

export const languageNames: Record<SupportedLanguage, string> = {
  en: "English",
  es: "Español",
};

/**
 * Parse a language code and return a valid SupportedLanguage
 * Handles cases like "es-AR" -> "es"
 */
export function parseLanguage(lng: string): SupportedLanguage {
  if (supportedLanguages.includes(lng as SupportedLanguage)) {
    return lng as SupportedLanguage;
  }
  // Handle cases like "es-AR" -> "es"
  const baseLng = lng.split("-")[0];
  if (supportedLanguages.includes(baseLng as SupportedLanguage)) {
    return baseLng as SupportedLanguage;
  }
  return "en";
}
