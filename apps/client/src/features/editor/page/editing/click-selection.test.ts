import { describe, it, expect } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import { nextSelectionForClick } from "./click-selection";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// Stack(1) > [Group(2) > [Text(3)], Title(4)]; Box(5)
const nodes: PageNode[] = [
  {
    id: ID(1),
    type: "Stack",
    children: [
      { id: ID(2), type: "Group", children: [{ id: ID(3), type: "Text" }] },
      { id: ID(4), type: "Title" },
    ],
  },
  { id: ID(5), type: "Box" },
];

describe("nextSelectionForClick", () => {
  it("selects the top-level node of the clicked branch first", () => {
    expect(nextSelectionForClick(nodes, null, ID(3), false)).toBe(ID(1));
  });

  it("goes one level deeper on each click in the same branch", () => {
    expect(nextSelectionForClick(nodes, ID(1), ID(3), false)).toBe(ID(2));
    expect(nextSelectionForClick(nodes, ID(2), ID(3), false)).toBe(ID(3));
  });

  it("stays on the deepest node when clicked again", () => {
    expect(nextSelectionForClick(nodes, ID(3), ID(3), false)).toBe(ID(3));
  });

  it("selects the nearest common ancestor first when the click is in another branch", () => {
    // Text(3) is selected; a click on Title(4) lands in the same Stack: the Stack is the
    // common ancestor, so the selection goes one level down toward Title
    expect(nextSelectionForClick(nodes, ID(3), ID(4), false)).toBe(ID(4));
    // From Box(5) (another root) a click on Text(3) goes to its root first
    expect(nextSelectionForClick(nodes, ID(5), ID(3), false)).toBe(ID(1));
  });

  it("selects exactly the clicked node with Ctrl or Cmd", () => {
    expect(nextSelectionForClick(nodes, ID(1), ID(3), true)).toBe(ID(3));
  });

  it("selects the clicked id when it is not in the tree", () => {
    expect(nextSelectionForClick(nodes, null, ID(99), false)).toBe(ID(99));
  });
});
