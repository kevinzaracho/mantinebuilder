import { describe, expect, it } from "vite-plus/test";
import i18nSource from "./index.ts?raw";

/**
 * Every namespace file in public/locales has the same keys in English and Spanish, the same
 * {{placeholders}} in both, and is registered with i18next (a file nothing loads is dead copy).
 */

const LOCALE_FILES = import.meta.glob<Record<string, unknown>>("../../../public/locales/*/*.json", {
  eager: true,
  import: "default",
});

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function localeKey(lang: string, namespace: string): string {
  return `../../../public/locales/${lang}/${namespace}.json`;
}

function readLocale(lang: string, namespace: string): Map<string, string> {
  const data = LOCALE_FILES[localeKey(lang, namespace)];
  if (data === undefined) throw new Error(`Missing ${lang}/${namespace}.json`);
  return flatten(data as Json);
}

function flatten(value: Json, prefix = ""): Map<string, string> {
  const leaves = new Map<string, string>();
  if (typeof value === "string") {
    leaves.set(prefix, value);
  } else if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      for (const [path, text] of flatten(child, prefix ? `${prefix}.${key}` : key)) {
        leaves.set(path, text);
      }
    }
  }
  return leaves;
}

/** `{{name}}` placeholders of a string, sorted and joined. */
function placeholders(text: string): string {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)]
    .map((match) => match[1]!)
    .sort()
    .join(",");
}

function namespacesIn(lang: string): string[] {
  return Object.keys(LOCALE_FILES)
    .map((path) => /\/locales\/(\w+)\/(\w+)\.json$/.exec(path))
    .filter((match): match is RegExpExecArray => match !== null && match[1] === lang)
    .map((match) => match[2]!)
    .sort();
}

/** Namespaces listed in the `ns` array of the i18next setup. */
function registeredNamespaces(): string[] {
  const block = /ns:\s*\[([^\]]*)\]/.exec(i18nSource)?.[1] ?? "";
  return [...block.matchAll(/"(\w+)"/g)].map((match) => match[1]!).sort();
}

describe("auth app locale files", () => {
  const namespaces = namespacesIn("en");

  it("have the same namespaces in English and Spanish", () => {
    expect(namespacesIn("es")).toEqual(namespaces);
  });

  it("register every namespace with i18next", () => {
    expect(registeredNamespaces()).toEqual(namespaces);
  });

  it.each(namespaces)("%s: same keys in English and Spanish", (namespace) => {
    const english = [...readLocale("en", namespace).keys()].sort();
    const spanish = [...readLocale("es", namespace).keys()].sort();
    expect(spanish.filter((key) => !english.includes(key))).toEqual([]);
    expect(english.filter((key) => !spanish.includes(key))).toEqual([]);
  });

  it.each(namespaces)("%s: same placeholders in both languages", (namespace) => {
    const english = readLocale("en", namespace);
    const spanish = readLocale("es", namespace);
    const mismatched = [...english.keys()].filter(
      (key) => placeholders(english.get(key) ?? "") !== placeholders(spanish.get(key) ?? ""),
    );
    expect(mismatched).toEqual([]);
  });
});
