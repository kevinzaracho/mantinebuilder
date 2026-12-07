import { describe, it, expect } from "vite-plus/test";
import { describeToolStep, isMutatingTool } from "./describe-step";

describe("describeToolStep", () => {
  it("names a single inserted heading with its text", () => {
    const step = describeToolStep("insert_nodes", {
      parentId: null,
      nodes: [{ type: "Title", props: { children: "Fresh coffee, every morning" } }],
    });
    expect(step).toEqual({
      key: "step.insert",
      values: { what: 'Title "Fresh coffee, every morning"' },
    });
  });

  it("counts several inserted nodes and names the first one", () => {
    const step = describeToolStep("insert_nodes", {
      parentId: null,
      nodes: [{ type: "Stack" }, { type: "Button" }, { type: "Text" }],
    });
    expect(step).toEqual({ key: "step.insertMany", values: { count: 3, what: "Stack" } });
  });

  it("truncates long heading text", () => {
    const long = "x".repeat(80);
    const step = describeToolStep("replace_node", {
      nodeId: "a",
      node: { type: "Title", props: { children: long } },
    });
    const what = String(step?.values["what"]);
    expect(what.length).toBeLessThan(60);
    expect(what.endsWith('…"')).toBe(true);
  });

  it("counts changed props, unset props and text on an update", () => {
    const step = describeToolStep("update_node", {
      nodeId: "a",
      props: { size: "lg", color: "blue" },
      unsetProps: ["radius"],
      text: "Hi",
    });
    expect(step).toEqual({ key: "step.update", values: { count: 4 } });
  });

  it("describes removals, theme changes and palettes", () => {
    expect(describeToolStep("remove_nodes", { nodeIds: ["a", "b"] })).toEqual({
      key: "step.remove",
      values: { count: 2 },
    });
    expect(
      describeToolStep("update_theme", { set: [{ path: ["primaryColor"], value: "brand" }] }),
    ).toEqual({
      key: "step.theme",
      values: { count: 1 },
    });
    expect(
      describeToolStep("generate_color_scale", { name: "brand", baseColor: "#3b5bdb" }),
    ).toEqual({
      key: "step.palette",
      values: { name: "brand" },
    });
  });

  it("returns null for read-only tools", () => {
    expect(describeToolStep("get_page", {})).toBeNull();
    expect(describeToolStep("search_icons", { query: "star" })).toBeNull();
    expect(isMutatingTool("get_page")).toBe(false);
    expect(isMutatingTool("insert_nodes")).toBe(true);
  });
});
