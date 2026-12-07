/**
 * Where a new node goes when the user inserts it from the insert panel: right after the selected
 * node, in the same parent. With no selection, or when the selection is a slot value (which has
 * no siblings), the node is appended to the page root.
 */

export interface InsertionPoint {
  parentId: string | null;
  index: number;
}

export interface InsertionTree {
  /** Index among siblings, or -1 when the node is not a regular child (slot values). */
  getNodeIndex: (nodeId: string) => number;
  getParentNode: (nodeId: string) => { id: string } | null;
  /** Number of root nodes on the page. */
  rootCount: number;
}

export function insertionPoint(selectedNodeId: string | null, tree: InsertionTree): InsertionPoint {
  const appendToRoot: InsertionPoint = { parentId: null, index: tree.rootCount };
  if (selectedNodeId === null) return appendToRoot;

  const index = tree.getNodeIndex(selectedNodeId);
  if (index < 0) return appendToRoot;

  return { parentId: tree.getParentNode(selectedNodeId)?.id ?? null, index: index + 1 };
}
