import { describe, expect, it } from "vite-plus/test";
import { buildCatalog, rankNames } from "./catalog";
import { FIXTURE_COMPONENTS, fixtureCatalog } from "./testing/fixtures";

describe("buildCatalog", () => {
  it("lists component types in source order", () => {
    const catalog = fixtureCatalog();
    expect(catalog.componentTypes).toEqual(Object.keys(FIXTURE_COMPONENTS));
    expect(catalog.hasComponent("Button")).toBe(true);
    expect(catalog.hasComponent("Sparkle")).toBe(false);
  });

  it("finds a prop by component and name", () => {
    const catalog = fixtureCatalog();
    expect(catalog.findProp("Button", "leftSection")?.type).toBe("slot");
    expect(catalog.findProp("Button", "nope")).toBeUndefined();
    expect(catalog.findProp("Nope", "children")).toBeUndefined();
  });

  it("returns the default props from the source, as a copy", () => {
    const catalog = fixtureCatalog();
    const defaults = catalog.defaultProps("Stack");
    expect(defaults).toEqual({ gap: "md" });
    defaults["gap"] = "xl";
    expect(catalog.defaultProps("Stack")).toEqual({ gap: "md" });
  });

  it("builds the docs for a component, with slot flags and option values", () => {
    const docs = fixtureCatalog().docs("Button");
    expect(docs?.type).toBe("Button");
    expect(docs?.category).toBe("Inputs");
    const variant = docs?.props.find((prop) => prop.name === "variant");
    expect(variant?.options).toEqual(["filled", "light", "outline"]);
    expect(docs?.props.find((prop) => prop.name === "rightSection")?.slot).toBe(true);
    expect(fixtureCatalog().docs("Sparkle")).toBeUndefined();
  });

  it("writes a compact index with slot markers and the most important props first", () => {
    const index = fixtureCatalog().index();
    const buttonLine = index.split("\n").find((line) => line.startsWith("- Button"));
    expect(buttonLine).toBe(
      "- Button (Inputs): children, leftSection:slot, rightSection:slot, variant, fullWidth, gradient",
    );
    expect(index.split("\n")).toHaveLength(Object.keys(FIXTURE_COMPONENTS).length);
  });

  it("is deterministic: the same source gives the same index bytes", () => {
    expect(fixtureCatalog().index()).toBe(fixtureCatalog().index());
  });

  it("checks icons only when a list was given", () => {
    expect(fixtureCatalog().hasIcon("IconStar")).toBe(true);
    expect(fixtureCatalog().hasIcon("IconNope")).toBe(false);
    expect(fixtureCatalog({ icons: false }).hasIcon("IconNope")).toBe(true);
    expect(fixtureCatalog({ icons: false }).icons).toBeUndefined();
  });

  it("works with no categories, no defaults and no fonts", () => {
    const catalog = buildCatalog({ components: { Box: [] } });
    expect(catalog.index()).toBe("- Box");
    expect(catalog.defaultProps("Box")).toEqual({});
    expect(catalog.fonts).toEqual([]);
    expect(catalog.docs("Box")?.category).toBeUndefined();
  });
});

describe("search", () => {
  it("returns the first names for an empty query", () => {
    expect(rankNames(["b", "a", "c"], "", (name) => name, 2)).toEqual(["b", "a"]);
  });

  it("ignores spaces, dashes and underscores in the query", () => {
    const fonts = ["Roboto Slab", "Lora"];
    expect(rankNames(fonts, "robotoslab", (name) => name.toLowerCase(), 5)).toEqual([
      "Roboto Slab",
    ]);
    expect(rankNames(fonts, "roboto-slab", (name) => name.toLowerCase(), 5)).toEqual([
      "Roboto Slab",
    ]);
  });

  it("caps the limit between 1 and 100", () => {
    const names = Array.from({ length: 150 }, (_, index) => `icon${index}`);
    expect(rankNames(names, "icon", (name) => name, 500)).toHaveLength(100);
    expect(rankNames(names, "icon", (name) => name, 0)).toHaveLength(1);
  });

  it("sorts ties alphabetically", () => {
    expect(rankNames(["Beta", "Alpha"], "a", (name) => name.toLowerCase(), 5)).toEqual([
      "Alpha",
      "Beta",
    ]);
  });

  it("finds fonts through the catalog", () => {
    expect(fixtureCatalog().searchFonts("lor", 5)).toEqual(["Lora"]);
    expect(fixtureCatalog().searchFonts("", 2)).toEqual(["Inter", "Roboto"]);
  });
});
