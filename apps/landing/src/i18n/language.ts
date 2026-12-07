/**
 * Language of the landing page. English is the default. Spanish is served at /es, and the choice is
 * remembered on this device. The first visit from a Spanish browser goes to /es.
 */

export type Lang = "en" | "es";

export const LANGS: readonly Lang[] = ["en", "es"];

const STORAGE_KEY = "mantinebuilder.landing.lang";

/** Language of a browser language tag: "es-AR" is Spanish, anything else is English. */
export function langOfTag(tag: string | undefined): Lang {
  return tag?.toLowerCase().startsWith("es") ? "es" : "en";
}

/** The stored choice, or null when none was made (or storage is blocked). */
export function storedLang(
  storage: Pick<Storage, "getItem"> | null = localStorageOrNull(),
): Lang | null {
  try {
    const value = storage?.getItem(STORAGE_KEY);
    return value === "en" || value === "es" ? value : null;
  } catch {
    return null;
  }
}

/** Remembers the choice. Ignored when storage is blocked. */
export function rememberLang(
  lang: Lang,
  storage: Pick<Storage, "setItem"> | null = localStorageOrNull(),
): void {
  try {
    storage?.setItem(STORAGE_KEY, lang);
  } catch {
    // Private mode or blocked storage: the page still works, the choice is just not kept.
  }
}

/**
 * Where a visit to "/" goes. A stored choice wins. Without one, a Spanish browser goes to /es and
 * any other browser stays on English.
 */
export function startLang(stored: Lang | null, browserTag: string | undefined): Lang {
  return stored ?? langOfTag(browserTag);
}

function localStorageOrNull(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
