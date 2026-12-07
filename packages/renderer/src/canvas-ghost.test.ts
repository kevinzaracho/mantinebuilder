import { describe, expect, it } from "vite-plus/test";
import type { PageNode } from "@mantinebuilder/shared/schemas";
import { applyCanvasGhost, withoutGhost } from "./canvas-ghost";
import type { CanvasGhost } from "./canvas-bridge";

const tree: PageNode[] = [
  { id: "hero", type: "Stack", children: [{ id: "title", type: "Title" }] },
  { id: "footer", type: "Text" },
];

function ghost(overrides: Partial<CanvasGhost>): CanvasGhost {
  return { parentId: null, index: null, nodes: [], replacesId: null, ...overrides };
}

const preview = { id: "ghost-0", type: "Button" };

describe("applyCanvasGhost", () => {
  it("returns the page untouched when there is no ghost or no node in it", () => {
    expect(applyCanvasGhost(tree, null)).toEqual(withoutGhost(tree));
    expect(applyCanvasGhost(tree, ghost({ nodes: [] })).nodes).toBe(tree);
  });

  it("appends to the page root when the index is null", () => {
    const view = applyCanvasGhost(tree, ghost({ nodes: [preview] }));
    expect(view.nodes.map((node) => node.id)).toEqual(["hero", "footer", "ghost-0"]);
    expect([...view.rootIds]).toEqual(["ghost-0"]);
    expect([...view.ids]).toEqual(["ghost-0"]);
  });

  it("inserts at an index on the page root, clamped to the children", () => {
    expect(
      applyCanvasGhost(tree, ghost({ index: 1, nodes: [preview] })).nodes.map((node) => node.id),
    ).toEqual(["hero", "ghost-0", "footer"]);
    expect(
      applyCanvasGhost(tree, ghost({ index: 99, nodes: [preview] })).nodes.map((node) => node.id),
    ).toEqual(["hero", "footer", "ghost-0"]);
    expect(
      applyCanvasGhost(tree, ghost({ index: 0, nodes: [preview] })).nodes.map((node) => node.id),
    ).toEqual(["ghost-0", "hero", "footer"]);
  });

  it("inserts into a container found anywhere in the tree", () => {
    const view = applyCanvasGhost(tree, ghost({ parentId: "hero", index: 0, nodes: [preview] }));
    const hero = view.nodes[0];
    expect(hero?.children?.map((node) => node.id)).toEqual(["ghost-0", "title"]);
    // The page itself is not mutated.
    expect(tree[0]?.children?.map((node) => node.id)).toEqual(["title"]);
  });

  it("previews nothing when the container is not on the page", () => {
    const view = applyCanvasGhost(tree, ghost({ parentId: "missing", nodes: [preview] }));
    expect(view.nodes).toBe(tree);
    expect(view.ids.size).toBe(0);
    expect(view.rootIds.size).toBe(0);
  });

  it("replaces the node in place and hides the original", () => {
    const view = applyCanvasGhost(tree, ghost({ replacesId: "title", nodes: [preview] }));
    const hero = view.nodes[0];
    expect(hero?.children?.map((node) => node.id)).toEqual(["ghost-0"]);
    expect(view.nodes[1]?.id).toBe("footer");
  });

  it("replaces a top-level node", () => {
    const view = applyCanvasGhost(tree, ghost({ replacesId: "footer", nodes: [preview] }));
    expect(view.nodes.map((node) => node.id)).toEqual(["hero", "ghost-0"]);
  });

  it("previews nothing when the node to replace is not on the page", () => {
    expect(applyCanvasGhost(tree, ghost({ replacesId: "nope", nodes: [preview] })).nodes).toBe(
      tree,
    );
  });

  it("collects the ids of children and slot nodes inside the ghost", () => {
    const withChildren: PageNode = {
      id: "ghost-0",
      type: "Stack",
      children: [{ id: "ghost-1", type: "Title" }],
    };
    const withSlot: PageNode = {
      id: "ghost-2",
      type: "Button",
      props: { leftSection: { id: "ghost-3", type: "TablerIcon" }, children: "Go" },
    };
    const view = applyCanvasGhost(tree, ghost({ nodes: [withChildren, withSlot] }));
    expect([...view.ids].sort()).toEqual(["ghost-0", "ghost-1", "ghost-2", "ghost-3"]);
    expect([...view.rootIds].sort()).toEqual(["ghost-0", "ghost-2"]);
  });
});
