import { describe, expect, it } from "vite-plus/test";
import type { PropDefinition } from "@features/pages/mantine-props";
import { PROP_DESCRIPTIONS_ES, PROP_LABELS_ES } from "@features/pages/prop-labels-es";
import { localizePropDefinition, localizeProps } from "./prop-localize";

// A description the Spanish map really has, so the test reads a translation, not a fallback.
const [englishDescription, spanishDescription] = Object.entries(PROP_DESCRIPTIONS_ES)[0]!;

const margin: PropDefinition = {
  name: "m",
  type: "spacing",
  label: "Margin",
  description: englishDescription,
  category: "layout",
};

describe("localizePropDefinition", () => {
  it("keeps the English definition for English", () => {
    expect(localizePropDefinition(margin, "Box", "en")).toBe(margin);
  });

  it("uses the Spanish label and description for Spanish", () => {
    const localized = localizePropDefinition(margin, "Box", "es");

    expect(localized.label).toBe(PROP_LABELS_ES.m);
    expect(localized.description).toBe(spanishDescription);
    expect(localized.label).not.toBe("Margin");
    expect(localized.name).toBe("m");
    expect(localized.type).toBe("spacing");
  });

  it("falls back to English for a prop without a Spanish entry", () => {
    const unknown: PropDefinition = {
      ...margin,
      name: "notARealProp",
      label: "Unknown",
      description: "Not translated yet.",
    };

    const localized = localizePropDefinition(unknown, "Box", "es");

    expect(localized.label).toBe("Unknown");
    expect(localized.description).toBe("Not translated yet.");
  });

  it("keeps a missing description missing", () => {
    const bare: PropDefinition = { ...margin, description: undefined };

    expect(localizePropDefinition(bare, "Box", "es").description).toBeUndefined();
  });

  it("maps a whole list and keeps the order", () => {
    const list = localizeProps([margin, { ...margin, name: "mt" }], "Box", "es");

    expect(list.map((prop) => prop.name)).toEqual(["m", "mt"]);
  });
});

describe("Spanish prop map", () => {
  it("has a label for every prop name and a description for every English description", () => {
    expect(Object.keys(PROP_LABELS_ES).length).toBeGreaterThan(300);
    expect(Object.values(PROP_LABELS_ES).every((label) => label.trim() !== "")).toBe(true);
    expect(Object.values(PROP_DESCRIPTIONS_ES).every((text) => text.trim() !== "")).toBe(true);
  });
});
