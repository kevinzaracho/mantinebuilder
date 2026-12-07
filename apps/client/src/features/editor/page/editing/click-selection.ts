/**
 * What a click on the canvas selects. A click picks the node under the pointer's branch, one level
 * deeper each time the same area is clicked again. The first click on a branch selects its
 * top-level node; a click that lands in a different branch goes to the nearest common ancestor
 * first. Ctrl/Cmd + click selects exactly the node clicked.
 */

import type { PageNode } from "@shared/schemas";
import { pathTo } from "./tree-nav";

/** The ids from the root down to the node, the node included (empty when it is not in the tree) */
function chainOf(nodes: PageNode[], nodeId: string): string[] {
  return pathTo(nodes, nodeId).map((node) => node.id);
}

/** Index of the deepest id both chains share, or -1 */
function nearestCommonIndex(first: string[], second: string[]): number {
  let common = -1;
  const length = Math.min(first.length, second.length);
  for (let index = 0; index < length; index++) {
    if (first[index] !== second[index]) break;
    common = index;
  }
  return common;
}

/**
 * The node to select after clicking `clickedNodeId` while `selectedNodeId` is selected (or null).
 * Returns the current selection when a click changes nothing.
 */
export function nextSelectionForClick(
  nodes: PageNode[],
  selectedNodeId: string | null,
  clickedNodeId: string,
  ctrlKey: boolean,
): string | null {
  if (ctrlKey) return clickedNodeId;

  const clicked = chainOf(nodes, clickedNodeId);
  if (clicked.length === 0) return clickedNodeId;
  if (!selectedNodeId) return clicked[0] ?? clickedNodeId;
  if (selectedNodeId === clickedNodeId) return selectedNodeId;

  // Same branch: go one level deeper into the clicked chain
  const inBranch = clicked.indexOf(selectedNodeId);
  if (inBranch !== -1) {
    return clicked[inBranch + 1] ?? selectedNodeId;
  }

  // Another branch: the nearest common ancestor, then one level down toward the click
  const selected = chainOf(nodes, selectedNodeId);
  const common = nearestCommonIndex(selected, clicked);
  if (common === -1) return clicked[0] ?? clickedNodeId;
  return clicked[common + 1] ?? clicked[common] ?? clickedNodeId;
}
