import { describe, expect, it } from "vite-plus/test";
import { applyPageOp } from "./page-ops";
import { rebaseSnapshots } from "./undo";
import type { PageDoc, PageOp } from "./types";

const base: PageDoc = {
  nodes: [
    { id: "a", type: "Box", props: { color: "red" } },
    { id: "b", type: "Text", props: { size: "sm" } },
  ],
};

describe("rebaseSnapshots", () => {
  it("lets undo revert only the local change, keeping a remote change", () => {
    // The local user recolours "a". The undo snapshot is the doc before that edit.
    const localEdit: PageOp = { t: "node.props", nodeId: "a", set: { color: "blue" } };
    const undoStack = [base];
    const afterLocal = applyPageOp(base, localEdit);

    // A remote user sizes "b". The room broadcasts it; the local client rebases its undo stack.
    const remoteEdit: PageOp = { t: "node.props", nodeId: "b", set: { size: "lg" } };
    const rebased = rebaseSnapshots(undoStack, [remoteEdit], applyPageOp);
    const current = applyPageOp(afterLocal, remoteEdit);

    // Undo: restore the rebased snapshot. The remote size survives; the local colour is reverted.
    const undone = rebased[0];
    expect(undone?.nodes.find((n) => n.id === "a")?.props).toEqual({ color: "red" });
    expect(undone?.nodes.find((n) => n.id === "b")?.props).toEqual({ size: "lg" });
    expect(current.nodes.find((n) => n.id === "a")?.props).toEqual({ color: "blue" });
  });

  it("returns a new array and never mutates the snapshots it was given", () => {
    const snapshots = [base];
    const rebased = rebaseSnapshots(snapshots, [], applyPageOp);
    expect(rebased).not.toBe(snapshots);
    expect(rebased).toEqual(snapshots);
  });

  it("applies each remote op in order to every snapshot", () => {
    const apply = (doc: number[], op: number): number[] => [...doc, op];
    expect(rebaseSnapshots([[1], [2]], [10, 20], apply)).toEqual([
      [1, 10, 20],
      [2, 10, 20],
    ]);
  });
});
