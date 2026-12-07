import { describe, expect, it } from "vite-plus/test";
import { insertionPoint, type InsertionTree } from "./insertion-point";

/** Page: a, b (b1, b2), c. Slot values (index -1) are not children. */
const tree: InsertionTree = {
  rootCount: 3,
  getNodeIndex: (id) => ({ a: 0, b: 1, b1: 0, b2: 1, c: 2, icon: -1 })[id] ?? -1,
  getParentNode: (id) => (id === "b1" || id === "b2" ? { id: "b" } : null),
};

describe("insertionPoint", () => {
  it("appends to the page root when nothing is selected", () => {
    expect(insertionPoint(null, tree)).toEqual({ parentId: null, index: 3 });
  });

  it("inserts right after a root node", () => {
    expect(insertionPoint("a", tree)).toEqual({ parentId: null, index: 1 });
  });

  it("inserts right after a nested node, in the same parent", () => {
    expect(insertionPoint("b1", tree)).toEqual({ parentId: "b", index: 1 });
  });

  it("appends to the root when the selection is a slot value", () => {
    expect(insertionPoint("icon", tree)).toEqual({ parentId: null, index: 3 });
  });

  it("appends to the root when the selection is missing from the tree", () => {
    expect(insertionPoint("gone", tree)).toEqual({ parentId: null, index: 3 });
  });
});
