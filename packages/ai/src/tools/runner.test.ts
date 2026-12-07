import { describe, expect, it, vi } from "vite-plus/test";
import {
  applyPageOps,
  applyThemeOps,
  isPageOp,
  isThemeOp,
  type AnyOp,
  type PageDoc,
  type PageOp,
  type ThemeDoc,
  type ThemeOp,
} from "@mantinebuilder/collab";
import {
  fixtureCatalog,
  ROOT_ID,
  samplePage,
  sampleTheme,
  sequentialIds,
} from "../testing/fixtures";
import { createToolRunner, type ToolRunEnvironment } from "./runner";

/** An in-memory editor: applies ops to its page and theme, the way the editor store does. */
function harness(initial: { page?: PageDoc; theme?: ThemeDoc } = {}) {
  const state = {
    page: initial.page ?? samplePage(),
    theme: initial.theme ?? sampleTheme({ primaryColor: "blue" }),
  };
  const applied: AnyOp[][] = [];
  const selected: string[][] = [];
  const env: ToolRunEnvironment = {
    catalog: fixtureCatalog(),
    createId: sequentialIds(),
    getState: () => state,
    applyOps: (ops) => {
      applied.push(ops);
      const pageOps = ops.filter((op): op is PageOp => isPageOp(op));
      const themeOps = ops.filter((op): op is ThemeOp => isThemeOp(op));
      if (pageOps.length > 0) state.page = applyPageOps(state.page, pageOps);
      if (themeOps.length > 0) state.theme = applyThemeOps(state.theme, themeOps);
    },
    select: (ids) => selected.push(ids),
  };
  return { env, applied, selected, state };
}

describe("createToolRunner", () => {
  it("runs a page tool, applies its ops and returns JSON", () => {
    const { env, applied } = harness();
    const run = createToolRunner(env, "page");
    const result = run("insert_nodes", {
      parentId: null,
      nodes: [{ type: "Text", props: { children: "Hi" } }],
    });
    expect(result.isError).toBe(false);
    expect(JSON.parse(result.content)).toHaveProperty("ids");
    expect(applied).toHaveLength(1);
    expect(applied[0]?.[0]).toMatchObject({ t: "node.insert", parentId: null });
  });

  it("returns invalid input as an error result and applies nothing", () => {
    const { env, applied } = harness();
    const result = createToolRunner(env, "page")("insert_nodes", {
      parentId: null,
      nodes: [{ type: "Sparkle" }],
    });
    expect(result.isError).toBe(true);
    expect(JSON.parse(result.content)).toMatchObject({
      error: expect.stringContaining("unknown component type"),
    });
    expect(applied).toEqual([]);
  });

  it("refuses tools outside the mode", () => {
    const { env, applied } = harness();
    const result = createToolRunner(env, "theme")("insert_nodes", {
      parentId: null,
      nodes: [{ type: "Text" }],
    });
    expect(result.isError).toBe(true);
    expect(result.content).toContain("not available in theme mode");
    expect(applied).toEqual([]);
  });

  it("lets a page run read the theme but not change it", () => {
    const { env } = harness();
    const run = createToolRunner(env, "page");
    expect(run("get_theme", {}).isError).toBe(false);
    expect(run("update_theme", { set: [{ path: ["primaryColor"], value: "red" }] }).isError).toBe(
      true,
    );
  });

  it("reads fresh state for each call, so a later call can use an id from an earlier one", () => {
    const { env, state } = harness();
    const run = createToolRunner(env, "page");
    const first = run("insert_nodes", {
      parentId: ROOT_ID,
      nodes: [{ type: "Text", ref: "t", props: { children: "New" } }],
    });
    const newId = (JSON.parse(first.content) as { refs: Record<string, string> }).refs["t"];
    expect(newId).toBeDefined();
    const second = run("update_node", { nodeId: newId, text: "Newer" });
    expect(second.isError).toBe(false);
    expect(JSON.stringify(state.page)).toContain("Newer");
  });

  it("selects nodes through the optional callback", () => {
    const { env, selected } = harness();
    const run = createToolRunner(env, "page");
    run("select_nodes", { nodeIds: [ROOT_ID, "missing"] });
    expect(selected).toEqual([[ROOT_ID]]);
  });

  it("does not call the editor for read-only tools", () => {
    const applyOps = vi.fn();
    const env: ToolRunEnvironment = {
      catalog: fixtureCatalog(),
      createId: sequentialIds(),
      getState: () => ({ page: samplePage(), theme: sampleTheme() }),
      applyOps,
    };
    createToolRunner(env, "page")("get_page", {});
    expect(applyOps).not.toHaveBeenCalled();
  });
});
