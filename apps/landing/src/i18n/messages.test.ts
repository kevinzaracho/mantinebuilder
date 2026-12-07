import { describe, expect, it } from "vite-plus/test";
import { messages, type Messages } from "./messages";

/** Every string leaf of the copy, with its key path. */
function leaves(value: unknown, path = ""): Array<[string, string]> {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => leaves(item, `${path}[${index}]`));
  }
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, child]) =>
      leaves(child, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

describe("landing copy", () => {
  it("has the same shape in English and Spanish", () => {
    const english = leaves(messages.en).map(([path]) => path);
    const spanish = leaves(messages.es).map(([path]) => path);
    expect(spanish).toEqual(english);
  });

  it("has no empty strings except the Pro price period", () => {
    for (const lang of ["en", "es"] as const) {
      for (const [path, text] of leaves(messages[lang])) {
        if (path === "pricing.pro.period") continue;
        expect(text.trim(), `${lang}: ${path}`).not.toBe("");
      }
    }
  });

  it("writes Spanish in the rioplatense form, not the tú form", () => {
    const spanish = leaves(messages.es)
      .map(([, text]) => text)
      .join(" ");
    expect(spanish).not.toMatch(/\btú\b|\btienes\b|\beres\b|\bpuedes\b/i);
  });

  it("keeps the Pro and Free numbers the same in both languages", () => {
    const english: Messages = messages.en;
    const spanish: Messages = messages.es;
    expect(english.pricing.free.items).toHaveLength(spanish.pricing.free.items.length);
    expect(english.pricing.pro.items).toHaveLength(spanish.pricing.pro.items.length);
  });
});
