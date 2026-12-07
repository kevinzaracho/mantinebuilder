import { describe, expect, it } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import {
  collectExpandableIds,
  flattenTree,
  indentCommand,
  locateNode,
  moveStepCommand,
  outdentCommand,
} from "./tree-model";

const node = (
  id: string,
  type: string,
  children?: PageNode[],
  props?: PageNode["props"],
): PageNode => ({
  id,
  type,
  ...(children ? { children } : {}),
  ...(props ? { props } : {}),
});

/**
 * Page: Stack(a, b(b1, b2)), Text(c). The Button's leftSection is a slot value (icon) with no
 * siblings and no children of its own.
 */
const page: PageNode[] = [
  node("a", "Title"),
  node("b", "Stack", [node("b1", "Text"), node("b2", "Text")]),
  node("c", "Button", undefined, { leftSection: node("icon", "TablerIcon") }),
];

describe("flattenTree", () => {
  it("lists rows in display order with depth, position and set size", () => {
    const rows = flattenTree(page, new Set());
    expect(rows.map((row) => row.id)).toEqual(["a", "b", "b1", "b2", "c", "icon"]);
    const b1 = rows.find((row) => row.id === "b1");
    expect(b1).toMatchObject({ depth: 1, parentId: "b", posInSet: 1, setSize: 2 });
    const c = rows.find((row) => row.id === "c");
    expect(c).toMatchObject({
      depth: 0,
      parentId: null,
      posInSet: 3,
      setSize: 3,
      expandable: true,
    });
  });

  it("hides the children of collapsed nodes", () => {
    const rows = flattenTree(page, new Set(["b"]));
    expect(rows.map((row) => row.id)).toEqual(["a", "b", "c", "icon"]);
    expect(rows.find((row) => row.id === "b")).toMatchObject({ expandable: true, expanded: false });
  });

  it("shows slot values under their owner and marks them", () => {
    const icon = flattenTree(page, new Set()).find((row) => row.id === "icon");
    expect(icon).toMatchObject({ parentId: "c", slotName: "leftSection", depth: 1 });
  });

  it("marks leaves as not expandable", () => {
    const leaf = flattenTree(page, new Set()).find((row) => row.id === "a");
    expect(leaf).toMatchObject({ expandable: false, expanded: false });
  });
});

describe("collectExpandableIds", () => {
  it("returns the nodes that have rows under them, including slot owners", () => {
    expect(collectExpandableIds(page)).toEqual(["b", "c"]);
  });
});

describe("locateNode", () => {
  it("finds root, nested and slot nodes", () => {
    expect(locateNode(page, "a")).toMatchObject({ parent: null, index: 0, isSlot: false });
    expect(locateNode(page, "b2")).toMatchObject({
      parent: expect.objectContaining({ id: "b" }),
      index: 1,
    });
    expect(locateNode(page, "icon")).toMatchObject({ isSlot: true });
    expect(locateNode(page, "missing")).toBeNull();
  });
});

describe("moveStepCommand", () => {
  it("moves a node one step among its siblings", () => {
    expect(moveStepCommand(page, "b", "up")).toEqual({ nodeId: "b", parentId: null, index: 0 });
    expect(moveStepCommand(page, "b", "down")).toEqual({ nodeId: "b", parentId: null, index: 2 });
    expect(moveStepCommand(page, "b2", "down")).toBeNull();
    expect(moveStepCommand(page, "b1", "up")).toBeNull();
  });

  it("refuses to move slot values", () => {
    expect(moveStepCommand(page, "icon", "up")).toBeNull();
  });
});

describe("indentCommand and outdentCommand", () => {
  it("indents a node into the previous sibling, as its last child", () => {
    expect(indentCommand(page, "b")).toEqual({ nodeId: "b", parentId: "a", index: 0 });
    expect(indentCommand(page, "a")).toBeNull();
  });

  it("refuses to indent into a node that cannot hold children", () => {
    const pageWithImage: PageNode[] = [node("img", "Image"), node("x", "Text")];
    expect(indentCommand(pageWithImage, "x")).toBeNull();
  });

  it("outdents a child to sit right after its parent", () => {
    expect(outdentCommand(page, "b2")).toEqual({ nodeId: "b2", parentId: null, index: 2 });
    expect(outdentCommand(page, "b")).toBeNull();
  });
});
