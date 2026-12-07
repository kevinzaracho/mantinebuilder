import { describe, expect, it } from "vite-plus/test";
import {
  GROUP_ID,
  fixtureCatalog,
  samplePage,
  sampleTheme,
  sequentialIds,
} from "../testing/fixtures";
import { runTool, type ToolEnvironment, type ToolState } from "./execute";
import { findToolDefinition } from "./schemas";

function parentIdType(name: string): unknown {
  const properties = findToolDefinition(name)?.inputSchema["properties"] as
    | Record<string, { type?: unknown }>
    | undefined;
  return properties?.["parentId"]?.type;
}

function state(): ToolState {
  return { page: samplePage(), theme: sampleTheme() };
}

function environment(): ToolEnvironment {
  return { catalog: fixtureCatalog(), createId: sequentialIds() };
}

describe("parentId in the tool schemas", () => {
  it("declares null as a valid parentId for insert_nodes and move_node", () => {
    expect(parentIdType("insert_nodes")).toEqual(["string", "null"]);
    expect(parentIdType("move_node")).toEqual(["string", "null"]);
  });

  it("reads null, '', 'root' and 'null' as the page root", () => {
    const insert = findToolDefinition("insert_nodes")?.input;
    for (const spelling of [null, "", "root", "null", " Root "]) {
      const parsed = insert?.safeParse({ parentId: spelling, nodes: [{ type: "Title" }] });
      expect(parsed?.success).toBe(true);
      expect(parsed?.data).toMatchObject({ parentId: null });
    }
  });

  it("keeps a real container id as it is", () => {
    const parsed = findToolDefinition("insert_nodes")?.input.safeParse({
      parentId: GROUP_ID,
      nodes: [{ type: "Title" }],
    });
    expect(parsed?.data).toMatchObject({ parentId: GROUP_ID });
  });

  it("still refuses a missing parentId", () => {
    const parsed = findToolDefinition("insert_nodes")?.input.safeParse({
      nodes: [{ type: "Title" }],
    });
    expect(parsed?.success).toBe(false);
  });
});

describe("runTool with a page-root spelling", () => {
  it("inserts at the page root when parentId is 'root'", () => {
    const outcome = runTool(
      "insert_nodes",
      { parentId: "root", nodes: [{ type: "Title" }] },
      state(),
      environment(),
    );
    expect(outcome).toMatchObject({ ok: true, ops: [{ t: "node.insert", parentId: null }] });
  });

  it("moves a node to the page root when parentId is 'null'", () => {
    const outcome = runTool(
      "move_node",
      { nodeId: GROUP_ID, parentId: "null", index: 1 },
      state(),
      environment(),
    );
    expect(outcome).toMatchObject({
      ok: true,
      ops: [{ t: "node.move", parentId: null, index: 1 }],
    });
  });
});
