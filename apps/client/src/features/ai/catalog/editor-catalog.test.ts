import { describe, it, expect } from "vite-plus/test";
import { buildEditorCatalog } from "./editor-catalog";

describe("buildEditorCatalog", () => {
  const catalog = buildEditorCatalog(["inter", "roboto-slab"]);

  it("offers the components the renderer can draw, with their props", () => {
    expect(catalog.hasComponent("Button")).toBe(true);
    expect(catalog.hasComponent("Stack")).toBe(true);
    expect(catalog.hasComponent("NoSuchComponent")).toBe(false);
    expect(catalog.docs("Button")?.props.length).toBeGreaterThan(0);
  });

  it("uses the page builder's default props for a new node", () => {
    expect(catalog.defaultProps("Stack")).toEqual({ gap: "md" });
  });

  it("checks icons against the Tabler names and searches them", () => {
    expect(catalog.hasIcon("IconStar")).toBe(true);
    expect(catalog.hasIcon("IconNotAnIcon")).toBe(false);
    expect(catalog.searchIcons("star", 5)).toContain("IconStar");
  });

  it("searches the font ids a theme can store", () => {
    expect(catalog.fonts).toEqual(["inter", "roboto-slab"]);
    expect(catalog.searchFonts("rob", 5)).toEqual(["roboto-slab"]);
  });

  it("lists every component in the prompt index with its category", () => {
    const index = catalog.index();
    expect(index).toContain("- Button");
    expect(index).toMatch(/- Stack \(Layout\)/);
  });
});
