import { describe, expect, it } from "vite-plus/test";
import { pageDocFromRow, themeDocFromRow } from "./doc-store";

describe("D1 row to room doc", () => {
  it("puts a stored page into canonical form (no empty props, children or meta)", () => {
    const doc = pageDocFromRow(
      [{ id: "00000000-0000-4000-8000-000000000001", type: "Text", props: {}, children: [] }],
      null,
    );
    expect(doc).toEqual({
      nodes: [{ id: "00000000-0000-4000-8000-000000000001", type: "Text" }],
    });
    expect(doc).not.toHaveProperty("settings");
  });

  it("migrates Mantine 8 prop names in a stored tree", () => {
    const doc = pageDocFromRow(
      [{ id: "00000000-0000-4000-8000-000000000001", type: "Grid", props: { gutter: "md" } }],
      null,
    );
    expect(doc.nodes).toEqual([
      { id: "00000000-0000-4000-8000-000000000001", type: "Grid", props: { gap: "md" } },
    ]);
  });

  it("keeps settings when the row has them", () => {
    const doc = pageDocFromRow([], { canvas: { backgroundColor: "#fff" } });
    expect(doc).toEqual({ nodes: [], settings: { canvas: { backgroundColor: "#fff" } } });
  });

  it("reads a theme row, parsing legacy string json and treating anything else as empty", () => {
    expect(themeDocFromRow({ primaryColor: "teal" })).toEqual({ json: { primaryColor: "teal" } });
    expect(themeDocFromRow('{"primaryColor":"grape"}')).toEqual({
      json: { primaryColor: "grape" },
    });
    expect(themeDocFromRow("not json")).toEqual({ json: {} });
    expect(themeDocFromRow(["an", "array"])).toEqual({ json: {} });
  });
});
