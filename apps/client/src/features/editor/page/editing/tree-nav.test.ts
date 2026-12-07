import { describe, it, expect } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import {
  canHoldChildren,
  childrenOf,
  findNode,
  firstChildIdOf,
  flattenNodes,
  isTextType,
  neighborId,
  nodeName,
  parentIdOf,
  pathTo,
} from "./tree-nav";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// Stack(1) > [Group(2) > [Text(4), Button(5)], Title(3)]; Button(5) has an icon slot (6)
const tree: PageNode[] = [
  {
    id: ID(1),
    type: "Stack",
    children: [
      {
        id: ID(2),
        type: "Group",
        children: [
          { id: ID(4), type: "Text", props: { children: "Hi" } },
          {
            id: ID(5),
            type: "Button",
            props: { children: "Go", icon: { id: ID(6), type: "TablerIcon" } },
          },
        ],
      },
      { id: ID(3), type: "Title", meta: { label: "Heading" } },
    ],
  },
  { id: ID(7), type: "Box" },
];

describe("canHoldChildren and isTextType", () => {
  it("knows the layout containers and the text components", () => {
    expect(canHoldChildren("Stack")).toBe(true);
    expect(canHoldChildren("Text")).toBe(false);
    expect(isTextType("Title")).toBe(true);
    expect(isTextType("Stack")).toBe(false);
  });
});

describe("nodeName", () => {
  it("uses the label when there is one", () => {
    expect(nodeName(tree[0]!.children![1]!)).toBe("Heading");
    expect(nodeName(tree[1]!)).toBe("Box");
    expect(nodeName({ id: ID(9), type: "Text", meta: { label: "  " } })).toBe("Text");
  });
});

describe("childrenOf and flattenNodes", () => {
  it("lists real children first, then slot nodes", () => {
    const button = findNode(tree, ID(5))!;
    expect(childrenOf(button).map((node) => node.id)).toEqual([ID(6)]);
  });

  it("returns every node depth first with its owner", () => {
    const entries = flattenNodes(tree).map((entry) => [entry.node.id, entry.parentId, entry.depth]);
    expect(entries).toEqual([
      [ID(1), null, 0],
      [ID(2), ID(1), 1],
      [ID(4), ID(2), 2],
      [ID(5), ID(2), 2],
      [ID(6), ID(5), 3],
      [ID(3), ID(1), 1],
      [ID(7), null, 0],
    ]);
  });
});

describe("pathTo", () => {
  it("returns the root-to-node trail, the node included", () => {
    expect(pathTo(tree, ID(4)).map((node) => node.type)).toEqual(["Stack", "Group", "Text"]);
  });

  it("returns an empty path for an unknown id", () => {
    expect(pathTo(tree, ID(99))).toEqual([]);
  });
});

describe("parentIdOf and firstChildIdOf", () => {
  it("finds the owner of a node, or null at the root", () => {
    expect(parentIdOf(tree, ID(4))).toBe(ID(2));
    expect(parentIdOf(tree, ID(6))).toBe(ID(5));
    expect(parentIdOf(tree, ID(1))).toBeNull();
    expect(parentIdOf(tree, ID(99))).toBeNull();
  });

  it("returns the first child, or null", () => {
    expect(firstChildIdOf(tree, ID(1))).toBe(ID(2));
    expect(firstChildIdOf(tree, ID(4))).toBeNull();
  });
});

describe("neighborId", () => {
  it("moves through the visible order and stops at the edges", () => {
    expect(neighborId(tree, ID(2), 1)).toBe(ID(4));
    expect(neighborId(tree, ID(4), -1)).toBe(ID(2));
    expect(neighborId(tree, ID(3), 1)).toBe(ID(7));
    expect(neighborId(tree, ID(1), -1)).toBeNull();
    expect(neighborId(tree, ID(7), 1)).toBeNull();
  });
});
