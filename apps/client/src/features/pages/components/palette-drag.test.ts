import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { PageNodeSchema } from "@shared/schemas";
import { isPaletteDrag, PALETTE_MIME, paletteNode, readPalettePayload } from "./palette-drag";

// The test setup mocks randomUUID with non-UUID strings; the schema check needs real ids.
beforeEach(() => {
  let counter = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
    counter += 1;
    return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("palette drag payloads", () => {
  it("recognises a palette drag from its types", () => {
    expect(isPaletteDrag([PALETTE_MIME, "text/plain"])).toBe(true);
    expect(isPaletteDrag(["text/plain"])).toBe(false);
  });

  it("reads component and section payloads and refuses malformed ones", () => {
    expect(readPalettePayload(JSON.stringify({ kind: "component", type: "Button" }))).toEqual({
      kind: "component",
      type: "Button",
    });
    expect(readPalettePayload(JSON.stringify({ kind: "section", id: "hero-centered" }))).toEqual({
      kind: "section",
      id: "hero-centered",
    });
    expect(readPalettePayload("not json")).toBeNull();
    expect(readPalettePayload(JSON.stringify({ kind: "component", type: "" }))).toBeNull();
    expect(readPalettePayload(JSON.stringify({ kind: "script", src: "x" }))).toBeNull();
    expect(readPalettePayload("null")).toBeNull();
  });

  it("turns a payload into a valid node", () => {
    const component = paletteNode({ kind: "component", type: "Badge" }, "en");
    expect(component?.type).toBe("Badge");
    expect(PageNodeSchema.safeParse(component).success).toBe(true);

    const section = paletteNode({ kind: "section", id: "footer-simple" }, "es");
    expect(section?.meta?.label).toBe("Footer simple");

    expect(paletteNode({ kind: "section", id: "nope" }, "en")).toBeNull();
  });
});
