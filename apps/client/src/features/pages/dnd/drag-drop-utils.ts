/**
 * Drag and Drop Utilities
 *
 * Helper functions for validating and executing drag and drop operations
 * in the component tree.
 */

import type { PageNode } from "@shared/schemas";
import {
  requiredParent,
  allowedChildren,
  noChildren,
  getNestingErrorMessage,
} from "./component-nesting-rules";

/**
 * Result of a move validation
 */
export interface MoveValidation {
  valid: boolean;
  error?: string;
}

/**
 * Drop position relative to the target node
 */
export type DropPosition = "before" | "inside" | "after";

/**
 * Find a node by ID in a tree
 */
export function findNodeById(nodes: PageNode[], nodeId: string): PageNode | null {
  for (const node of nodes) {
    if (node.id === nodeId) return node;
    if (node.children) {
      const found = findNodeById(node.children, nodeId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Find the parent of a node by ID
 */
export function findParentNode(nodes: PageNode[], nodeId: string): PageNode | null {
  for (const node of nodes) {
    if (node.children) {
      for (const child of node.children) {
        if (child.id === nodeId) return node;
      }
      const found = findParentNode(node.children, nodeId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Check if a node is a descendant of another node
 */
export function isDescendantOf(
  nodes: PageNode[],
  potentialDescendantId: string,
  ancestorId: string,
): boolean {
  const ancestor = findNodeById(nodes, ancestorId);
  if (!ancestor || !ancestor.children) return false;

  const checkDescendants = (children: PageNode[]): boolean => {
    for (const child of children) {
      if (child.id === potentialDescendantId) return true;
      if (child.children && checkDescendants(child.children)) return true;
    }
    return false;
  };

  return checkDescendants(ancestor.children);
}

/**
 * Get the index of a node within its parent's children array
 */
export function getNodeIndex(nodes: PageNode[], nodeId: string): number {
  // Check root level
  const rootIndex = nodes.findIndex((n) => n.id === nodeId);
  if (rootIndex !== -1) return rootIndex;

  // Check nested
  for (const node of nodes) {
    if (node.children) {
      const childIndex = node.children.findIndex((c) => c.id === nodeId);
      if (childIndex !== -1) return childIndex;
      const nestedIndex = getNodeIndex(node.children, nodeId);
      if (nestedIndex !== -1) return nestedIndex;
    }
  }

  return -1;
}

/**
 * Get siblings of a node (including the node itself)
 */
export function getSiblings(nodes: PageNode[], nodeId: string): PageNode[] {
  // Check root level
  if (nodes.some((n) => n.id === nodeId)) {
    return nodes;
  }

  // Check nested
  for (const node of nodes) {
    if (node.children) {
      if (node.children.some((c) => c.id === nodeId)) {
        return node.children;
      }
      const siblings = getSiblings(node.children, nodeId);
      if (siblings.length > 0) return siblings;
    }
  }

  return [];
}

/**
 * Validate if a node can be moved to a new location
 */
export function canMoveNode(params: {
  sourceNode: PageNode;
  targetParentId: string | null;
  targetParentType: string | null;
  nodesJson: PageNode[];
}): MoveValidation {
  const { sourceNode, targetParentId, targetParentType, nodesJson } = params;
  const sourceType = sourceNode.type;

  // 1. Cannot move a node into itself
  if (sourceNode.id === targetParentId) {
    return { valid: false, error: "Cannot move a component into itself" };
  }

  // 2. Cannot move a node into one of its descendants
  if (targetParentId && isDescendantOf(nodesJson, targetParentId, sourceNode.id)) {
    return { valid: false, error: "Cannot move a component into its own children" };
  }

  // 3. Check if moving to root level
  if (targetParentId === null) {
    // Check if source requires a specific parent
    if (requiredParent[sourceType]) {
      const allowedParents = requiredParent[sourceType].join(" or ");
      return {
        valid: false,
        error: `${sourceType} must be inside ${allowedParents}`,
      };
    }
    return { valid: true };
  }

  // 4. Check if source REQUIRES a specific parent type
  if (requiredParent[sourceType]) {
    const allowedParents = requiredParent[sourceType];
    if (!targetParentType || !allowedParents.includes(targetParentType)) {
      return {
        valid: false,
        error: getNestingErrorMessage(sourceType, targetParentType),
      };
    }
  }

  // 5. Check if target ONLY accepts specific children
  if (targetParentType && allowedChildren[targetParentType]) {
    const allowed = allowedChildren[targetParentType];
    if (!allowed.includes(sourceType)) {
      return {
        valid: false,
        error: getNestingErrorMessage(sourceType, targetParentType),
      };
    }
  }

  // 6. Check if target cannot have any children
  if (targetParentType && noChildren.includes(targetParentType)) {
    return {
      valid: false,
      error: `${targetParentType} cannot have children`,
    };
  }

  return { valid: true };
}

/**
 * Calculate drop position based on mouse position relative to element
 */
export function calculateDropPosition(
  mouseY: number,
  elementRect: DOMRect,
  canHaveChildren: boolean,
): DropPosition {
  const elementHeight = elementRect.height;
  const relativeY = mouseY - elementRect.top;

  // If the element can't have children, only before/after
  if (!canHaveChildren) {
    return relativeY < elementHeight / 2 ? "before" : "after";
  }

  // Divide the element into 3 zones
  const topZone = elementHeight * 0.25;
  const bottomZone = elementHeight * 0.75;

  if (relativeY < topZone) {
    return "before";
  } else if (relativeY > bottomZone) {
    return "after";
  } else {
    return "inside";
  }
}

/**
 * Get the final parent ID and index for a drop operation
 */
export function getDropTargetInfo(
  nodesJson: PageNode[],
  targetNodeId: string,
  position: DropPosition,
): { parentId: string | null; index: number } {
  const targetNode = findNodeById(nodesJson, targetNodeId);
  if (!targetNode) {
    return { parentId: null, index: 0 };
  }

  const parentNode = findParentNode(nodesJson, targetNodeId);
  const siblings = parentNode?.children ?? nodesJson;
  const targetIndex = siblings.findIndex((n) => n.id === targetNodeId);

  switch (position) {
    case "before":
      return {
        parentId: parentNode?.id ?? null,
        index: targetIndex,
      };
    case "after":
      return {
        parentId: parentNode?.id ?? null,
        index: targetIndex + 1,
      };
    case "inside":
      return {
        parentId: targetNodeId,
        index: targetNode.children?.length ?? 0,
      };
  }
}

/**
 * Get the depth level of a node in the tree
 */
export function getNodeDepth(nodesJson: PageNode[], nodeId: string, depth = 0): number {
  for (const node of nodesJson) {
    if (node.id === nodeId) return depth;
    if (node.children) {
      const childDepth = getNodeDepth(node.children, nodeId, depth + 1);
      if (childDepth !== -1) return childDepth;
    }
  }
  return -1;
}
