/**
 * Strings of the crash screen.
 *
 * They live in code, not in the i18n JSON files, on purpose: the screen shows when the app has
 * already failed, and the cause can be the very thing that loads translations (a lost
 * connection, a stale chunk after a deploy). It must be able to speak without any request.
 */

export type ErrorScreenLanguage = "en" | "es";

export interface ErrorScreenMessages {
  title: string;
  description: string;
  reload: string;
  home: string;
  copyDetails: string;
  copied: string;
  copyFailed: string;
  reportHint: string;
  detailsTitle: string;
}

export const ERROR_SCREEN_MESSAGES: Record<ErrorScreenLanguage, ErrorScreenMessages> = {
  en: {
    title: "Something went wrong",
    description:
      "This page ran into an unexpected problem. Reloading usually fixes it, and nothing you saved was lost.",
    reload: "Reload page",
    home: "Go to start",
    copyDetails: "Copy error details",
    copied: "Details copied",
    copyFailed: "Could not copy. Select the details below and copy them by hand.",
    reportHint: "If it keeps happening, send these details when you report the problem.",
    detailsTitle: "Technical details",
  },
  es: {
    title: "Algo salió mal",
    description:
      "Esta página tuvo un problema inesperado. Recargarla suele solucionarlo, y no se perdió nada de lo que guardaste.",
    reload: "Recargar la página",
    home: "Ir al inicio",
    copyDetails: "Copiar detalles del error",
    copied: "Detalles copiados",
    copyFailed: "No se pudo copiar. Seleccioná los detalles de abajo y copialos a mano.",
    reportHint: "Si sigue pasando, mandá estos detalles cuando reportes el problema.",
    detailsTitle: "Detalles técnicos",
  },
};

/** Language of the person: the one the app saved (i18next key) or the browser's. */
export function detectErrorScreenLanguage(): ErrorScreenLanguage {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem("i18nextLng");
  } catch {
    // Storage can be blocked: fall back to the browser language.
  }
  const language = saved ?? window.navigator.language ?? "en";
  return language.toLowerCase().startsWith("es") ? "es" : "en";
}
