/**
 * Every namespace the app loads has the same keys in English and Spanish, the same {{placeholders}}
 * in both, and is registered with i18next (a file nothing loads is dead copy).
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const LOCALES = join(import.meta.dirname, "../../../public/locales");
const I18N_CONFIG = join(import.meta.dirname, "index.ts");

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function readLocale(lang: string, file: string): Json {
  return JSON.parse(readFileSync(join(LOCALES, lang, file), "utf8")) as Json;
}

/** Every leaf of a locale file, keyed by its dotted path. */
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

function placeholders(text: string): string {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)]
    .map((match) => match[1]!)
    .sort()
    .join(",");
}

function namespacesIn(lang: string): string[] {
  return readdirSync(join(LOCALES, lang))
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.replace(/\.json$/, ""))
    .sort();
}

/** Namespaces listed in the `ns` array of the i18next setup. */
function registeredNamespaces(): string[] {
  const source = readFileSync(I18N_CONFIG, "utf8");
  const block = /ns:\s*\[([^\]]*)\]/.exec(source)?.[1] ?? "";
  return [...block.matchAll(/"(\w+)"/g)].map((match) => match[1]!).sort();
}

describe("client locale files", () => {
  const namespaces = namespacesIn("en");

  it("have the same namespaces in English and Spanish", () => {
    expect(namespacesIn("es")).toEqual(namespaces);
  });

  it("register every namespace with i18next", () => {
    expect(registeredNamespaces()).toEqual(namespaces);
  });

  it.each(namespaces)("%s: same keys in English and Spanish", (namespace) => {
    const english = [...flatten(readLocale("en", `${namespace}.json`)).keys()].sort();
    const spanish = [...flatten(readLocale("es", `${namespace}.json`)).keys()].sort();
    expect(spanish.filter((key) => !english.includes(key))).toEqual([]);
    expect(english.filter((key) => !spanish.includes(key))).toEqual([]);
  });

  it.each(namespaces)("%s: same placeholders in every string", (namespace) => {
    const english = flatten(readLocale("en", `${namespace}.json`));
    const spanish = flatten(readLocale("es", `${namespace}.json`));
    const mismatched = [...english.keys()].filter(
      (key) => placeholders(english.get(key) ?? "") !== placeholders(spanish.get(key) ?? ""),
    );
    expect(mismatched).toEqual([]);
  });

  it.each(namespaces)("%s: no Spanish string is blank unless English is blank", (namespace) => {
    const english = flatten(readLocale("en", `${namespace}.json`));
    const spanish = flatten(readLocale("es", `${namespace}.json`));
    const blank = [...spanish]
      .filter(([key, text]) => text.trim() === "" && (english.get(key) ?? "").trim() !== "")
      .map(([key]) => key);
    expect(blank).toEqual([]);
  });
});
