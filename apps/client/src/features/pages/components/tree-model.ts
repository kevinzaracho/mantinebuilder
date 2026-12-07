/**
 * Pure model behind the layers tree: the visible rows in order, and where keyboard commands
 * (move up/down, indent, outdent) would put a node. The React tree renders from this model and
 * the store applies the resulting move, so the rules here are the ones tested.
 *
 * Slot values (a Button's leftSection, a Badge's icon) are shown under their owner, after its
 * regular children. They have no siblings to reorder, so move commands skip them.
 */

import { getComponentSlotProps } from "@shared/constants";
import type { PageNode } from "@shared/schemas";
import { noChildren } from "../dnd/component-nesting-rules";

export interface ChildEntry {
  node: PageNode;
  /** Set for slot values. Regular children have none. */
  slotName?: string;
}

/** One visible row of the tree, in display order. */
export interface FlatTreeItem {
  id: string;
  node: PageNode;
  /** Owner of this row: the parent node, or the node whose slot holds it. Null at the root. */
  parentId: string | null;
  depth: number;
  /** One-based position among the siblings, and the sibling count (for aria-posinset/setsize). */
  posInSet: number;
  setSize: number;
  expandable: boolean;
  expanded: boolean;
  slotName?: string;
}

export interface MoveCommand {
  nodeId: string;
  parentId: string | null;
  /** Final index in the target parent's children (or in the root list). */
  index: number;
}

export function isPageNodeValue(value: unknown): value is PageNode {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as PageNode).id === "string" &&
    typeof (value as PageNode).type === "string"
  );
}

/** Slot values held in a node's props, in the order the component declares them. */
export function slotNodesOf(node: PageNode): { propName: string; node: PageNode }[] {
  if (!node.props) return [];
  const slots: { propName: string; node: PageNode }[] = [];
  for (const propName of getComponentSlotProps(node.type)) {
    const value = node.props[propName];
    if (isPageNodeValue(value)) slots.push({ propName, node: value });
  }
  return slots;
}

/** Everything shown under a node: regular children first, then slot values. */
export function childEntriesOf(node: PageNode): ChildEntry[] {
  return [
    ...(node.children ?? []).map((child) => ({ node: child })),
    ...slotNodesOf(node).map((slot) => ({ node: slot.node, slotName: slot.propName })),
  ];
}

/** Ids of every node that has rows under it. Collapse-all collapses these. */
export function collectExpandableIds(nodes: readonly PageNode[]): string[] {
  const ids: string[] = [];
  const visit = (list: readonly PageNode[]) => {
    for (const node of list) {
      const entries = childEntriesOf(node);
      if (entries.length === 0) continue;
      ids.push(node.id);
      visit(entries.map((entry) => entry.node));
    }
  };
  visit(nodes);
  return ids;
}

/** Visible rows in display order. Children of collapsed nodes are left out. */
export function flattenTree(
  nodes: readonly PageNode[],
  collapsedIds: ReadonlySet<string>,
): FlatTreeItem[] {
  const rows: FlatTreeItem[] = [];
  const visit = (entries: ChildEntry[], parentId: string | null, depth: number) => {
    entries.forEach((entry, position) => {
      const { node, slotName } = entry;
      const children = childEntriesOf(node);
      const expandable = children.length > 0;
      const expanded = expandable && !collapsedIds.has(node.id);
      rows.push({
        id: node.id,
        node,
        parentId,
        depth,
        posInSet: position + 1,
        setSize: entries.length,
        expandable,
        expanded,
        ...(slotName !== undefined ? { slotName } : {}),
      });
      if (expanded) visit(children, node.id, depth + 1);
    });
  };
  visit(
    nodes.map((node) => ({ node })),
    null,
    0,
  );
  return rows;
}

interface Location {
  parent: PageNode | null;
  siblings: PageNode[];
  index: number;
  isSlot: boolean;
}

/** Where a node sits: its parent, its sibling list and its index there. Null if not found. */
export function locateNode(nodes: readonly PageNode[], nodeId: string): Location | null {
  const rootIndex = nodes.findIndex((node) => node.id === nodeId);
  if (rootIndex !== -1) {
    return { parent: null, siblings: [...nodes], index: rootIndex, isSlot: false };
  }
  for (const node of nodes) {
    const childIndex = (node.children ?? []).findIndex((child) => child.id === nodeId);
    if (childIndex !== -1) {
      return { parent: node, siblings: node.children ?? [], index: childIndex, isSlot: false };
    }
    if (slotNodesOf(node).some((slot) => slot.node.id === nodeId)) {
      return { parent: node, siblings: [], index: -1, isSlot: true };
    }
    const deeper = locateNode(node.children ?? [], nodeId);
    if (deeper) return deeper;
  }
  return null;
}

/** Move one step up or down among the siblings. Null at the ends, or for slot values. */
export function moveStepCommand(
  nodes: readonly PageNode[],
  nodeId: string,
  direction: "up" | "down",
): MoveCommand | null {
  const location = locateNode(nodes, nodeId);
  if (!location || location.isSlot) return null;
  const target = location.index + (direction === "up" ? -1 : 1);
  if (target < 0 || target >= location.siblings.length) return null;
  return { nodeId, parentId: location.parent?.id ?? null, index: target };
}

/**
 * Make the previous sibling the parent (appended as its last child). Null when there is no
 * previous sibling or the previous sibling cannot hold children.
 */
export function indentCommand(nodes: readonly PageNode[], nodeId: string): MoveCommand | null {
  const location = locateNode(nodes, nodeId);
  if (!location || location.isSlot || location.index <= 0) return null;
  const previous = location.siblings[location.index - 1];
  if (!previous || noChildren.includes(previous.type)) return null;
  return { nodeId, parentId: previous.id, index: previous.children?.length ?? 0 };
}

/** Move the node out of its parent, right after the parent. Null at the root. */
export function outdentCommand(nodes: readonly PageNode[], nodeId: string): MoveCommand | null {
  const location = locateNode(nodes, nodeId);
  if (!location || location.isSlot || !location.parent) return null;
  const parentLocation = locateNode(nodes, location.parent.id);
  if (!parentLocation || parentLocation.isSlot) return null;
  return {
    nodeId,
    parentId: parentLocation.parent?.id ?? null,
    index: parentLocation.index + 1,
  };
}

/** Index of an id in the visible rows, or -1. */
export function rowIndexOf(rows: readonly FlatTreeItem[], nodeId: string | null): number {
  if (nodeId === null) return -1;
  return rows.findIndex((row) => row.id === nodeId);
}
