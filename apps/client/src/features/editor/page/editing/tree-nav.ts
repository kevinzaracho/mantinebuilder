/**
 * Read-only queries on the page's node tree: paths for the breadcrumb, neighbours for the arrow
 * keys, and which component types can hold children. Slot props (a node stored in `leftSection`,
 * `icon`...) count as children of their owner, shown after the real children, as the layers tree
 * shows them.
 */

import type { PageNode } from "@shared/schemas";
import { ALL_SLOT_PROP_NAMES } from "@shared/constants";

/** Component types that take children in the canvas: the layout containers. */
const CONTAINER_TYPES = new Set<string>([
  "Box",
  "Stack",
  "Group",
  "Container",
  "Card",
  "CardSection",
  "Paper",
  "Flex",
  "Center",
  "Grid",
  "GridCol",
  "SimpleGrid",
  "AspectRatio",
  "Fieldset",
  "List",
  "ScrollArea",
]);

/** Component types whose text can be edited inline on the canvas (their `children` is a string). */
const TEXT_TYPES = new Set<string>([
  "Title",
  "Text",
  "Anchor",
  "Button",
  "Badge",
  "Mark",
  "Code",
  "Kbd",
  "ListItem",
]);

export function canHoldChildren(type: string): boolean {
  return CONTAINER_TYPES.has(type);
}

export function isTextType(type: string): boolean {
  return TEXT_TYPES.has(type);
}

/** The name people see for a node: its label when it has one, otherwise the component type. */
export function nodeName(node: PageNode): string {
  const label = node.meta?.label?.trim();
  return label ? label : node.type;
}

function isPageNodeValue(value: unknown): value is PageNode {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as PageNode).id === "string" &&
    typeof (value as PageNode).type === "string"
  );
}

/** A node's structural children in tree order: real children, then slot props. */
export function childrenOf(node: PageNode): PageNode[] {
  const slots: PageNode[] = [];
  for (const propName of ALL_SLOT_PROP_NAMES) {
    const value = node.props?.[propName];
    if (isPageNodeValue(value)) slots.push(value);
  }
  return [...(node.children ?? []), ...slots];
}

export interface TreeEntry {
  node: PageNode;
  /** Owner of the node (its parent or the node holding it in a slot), null at the root. */
  parentId: string | null;
  depth: number;
}

/** Every node in the order the layers tree shows them, depth first. */
export function flattenNodes(nodes: PageNode[]): TreeEntry[] {
  const entries: TreeEntry[] = [];
  const visit = (list: PageNode[], parentId: string | null, depth: number) => {
    for (const node of list) {
      entries.push({ node, parentId, depth });
      visit(childrenOf(node), node.id, depth + 1);
    }
  };
  visit(nodes, null, 0);
  return entries;
}

/** The node with this id anywhere in the tree (slot props included), or null. */
export function findNode(nodes: PageNode[], id: string): PageNode | null {
  for (const entry of flattenNodes(nodes)) {
    if (entry.node.id === id) return entry.node;
  }
  return null;
}

/** Path from the root to the node, the node included. Empty when the node is not in the tree. */
export function pathTo(nodes: PageNode[], id: string): PageNode[] {
  const walk = (list: PageNode[], trail: PageNode[]): PageNode[] | null => {
    for (const node of list) {
      const nextTrail = [...trail, node];
      if (node.id === id) return nextTrail;
      const found = walk(childrenOf(node), nextTrail);
      if (found) return found;
    }
    return null;
  };
  return walk(nodes, []) ?? [];
}

/** The id of the node's owner, or null for a root node or a node that is not in the tree. */
export function parentIdOf(nodes: PageNode[], id: string): string | null {
  const entry = flattenNodes(nodes).find((item) => item.node.id === id);
  return entry?.parentId ?? null;
}

/** The first child (or slot node) of a node, or null when it has none. */
export function firstChildIdOf(nodes: PageNode[], id: string): string | null {
  const node = findNode(nodes, id);
  if (!node) return null;
  return childrenOf(node)[0]?.id ?? null;
}

/** The node before (step -1) or after (step 1) this one in tree order, or null at the edges. */
export function neighborId(nodes: PageNode[], id: string, step: 1 | -1): string | null {
  const entries = flattenNodes(nodes);
  const index = entries.findIndex((entry) => entry.node.id === id);
  if (index === -1) return null;
  return entries[index + step]?.node.id ?? null;
}
