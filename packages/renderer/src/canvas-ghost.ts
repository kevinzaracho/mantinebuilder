/**
 * The ghost preview on the canvas: the nodes an AI run is about to insert (or the node it is about
 * to replace) are merged into a copy of the page tree, so the canvas shows them where they will
 * land. Pure: the page tree it receives is never mutated.
 */

import type { PageNode } from "@mantinebuilder/shared/schemas";
import type { CanvasGhost } from "./canvas-bridge";

export interface GhostView {
  /** The page tree with the ghost nodes in place (and the replaced node removed) */
  nodes: PageNode[];
  /** Every id inside the ghost nodes, descendants and slot nodes included */
  ids: ReadonlySet<string>;
  /** The top-level ghost nodes: the renderer styles these, their children inherit the look */
  rootIds: ReadonlySet<string>;
}

const NO_IDS: ReadonlySet<string> = new Set<string>();

/** The tree unchanged, with no ghost. Returned whenever there is nothing to preview. */
export function withoutGhost(nodes: PageNode[]): GhostView {
  return { nodes, ids: NO_IDS, rootIds: NO_IDS };
}

/**
 * Merges the ghost into the tree. An insert goes into `parentId` (the page root for null) at
 * `index` (append for null). A replace puts the ghost where `replacesId` is and drops that node.
 * When the container or the node is not on the page, nothing is previewed: the run's own step
 * reports the problem, the preview does not guess.
 */
export function applyCanvasGhost(nodes: PageNode[], ghost: CanvasGhost | null): GhostView {
  if (!ghost || ghost.nodes.length === 0) return withoutGhost(nodes);

  const merged =
    ghost.replacesId !== null
      ? replaceInTree(nodes, ghost.replacesId, ghost.nodes)
      : editChildren(nodes, ghost.parentId, (children) =>
          insertAt(children, ghost.index, ghost.nodes),
        );
  if (merged === null) return withoutGhost(nodes);

  const ids = new Set<string>();
  for (const node of ghost.nodes) collectIds(node, ids);
  return { nodes: merged, ids, rootIds: new Set(ghost.nodes.map((node) => node.id)) };
}

/** Children of a container, with `edit` applied to them. Null when the container is not found. */
function editChildren(
  nodes: PageNode[],
  parentId: string | null,
  edit: (children: PageNode[]) => PageNode[],
): PageNode[] | null {
  if (parentId === null) return edit(nodes);
  return updateNode(nodes, parentId, (node) => ({
    ...node,
    children: edit(node.children ?? []),
  }));
}

/** The copy of the tree where the node `id` is replaced by the same node updated by `change`. */
function updateNode(
  nodes: PageNode[],
  id: string,
  change: (node: PageNode) => PageNode,
): PageNode[] | null {
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (!node) continue;
    if (node.id === id) {
      return [...nodes.slice(0, index), change(node), ...nodes.slice(index + 1)];
    }
    const inside = updateNode(node.children ?? [], id, change);
    if (inside !== null) {
      const updated: PageNode = { ...node, children: inside };
      return [...nodes.slice(0, index), updated, ...nodes.slice(index + 1)];
    }
  }
  return null;
}

/** The copy of the tree where the node `id` is replaced by `replacement` (several nodes allowed). */
function replaceInTree(nodes: PageNode[], id: string, replacement: PageNode[]): PageNode[] | null {
  const index = nodes.findIndex((node) => node.id === id);
  if (index !== -1) {
    return [...nodes.slice(0, index), ...replacement, ...nodes.slice(index + 1)];
  }
  for (let position = 0; position < nodes.length; position += 1) {
    const node = nodes[position];
    if (!node) continue;
    const inside = replaceInTree(node.children ?? [], id, replacement);
    if (inside !== null) {
      const updated: PageNode = { ...node, children: inside };
      return [...nodes.slice(0, position), updated, ...nodes.slice(position + 1)];
    }
  }
  return null;
}

function insertAt(children: PageNode[], index: number | null, nodes: PageNode[]): PageNode[] {
  const at = index === null ? children.length : Math.min(Math.max(index, 0), children.length);
  return [...children.slice(0, at), ...nodes, ...children.slice(at)];
}

/** Adds the id of a node, its children and the nodes in its slot props. */
function collectIds(node: PageNode, into: Set<string>): void {
  into.add(node.id);
  for (const child of node.children ?? []) collectIds(child, into);
  for (const value of Object.values(node.props ?? {})) {
    if (isNodeLike(value)) collectIds(value, into);
  }
}

function isNodeLike(value: unknown): value is PageNode {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { id?: unknown }).id === "string" &&
    typeof (value as { type?: unknown }).type === "string"
  );
}
