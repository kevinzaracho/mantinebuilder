/**
 * What the editor does with the selection. The keyboard map, the context menu and the selection
 * toolbar all call these, so each change has one implementation. They act on the page store
 * directly: each is one store update, so one undo step.
 */

import { createNodeWithDefaults } from "@features/pages/default-props";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import type { PageNode } from "@shared/schemas";
import { parseNodeText, serializeNode } from "./clipboard";
import { canHoldChildren, findNode, firstChildIdOf, neighborId, parentIdOf } from "./tree-nav";

/** Containers the editor can wrap a node in */
export const WRAPPER_TYPES = ["Stack", "Group", "Container", "Card"] as const;
export type WrapperType = (typeof WRAPPER_TYPES)[number];

function selectedId(): string | null {
  return usePageEditorStore.getState().selectedNodeId;
}

function selectedNode(): PageNode | null {
  const state = usePageEditorStore.getState();
  return state.selectedNodeId ? findNode(state.nodesJson, state.selectedNodeId) : null;
}

/** Selects a node (or nothing). Selection never changes the page, so it is not an undo step. */
export function selectNodeById(nodeId: string | null): void {
  usePageEditorStore.getState().selectNode(nodeId);
}

/** Duplicates the selected node right after itself and selects the copy. */
export function duplicateSelected(): string | null {
  const id = selectedId();
  if (!id) return null;
  const store = usePageEditorStore.getState();
  const copyId = store.duplicateNode(id);
  if (copyId) store.selectNode(copyId);
  return copyId;
}

/** Deletes the selected node, with its children. */
export function deleteSelected(): boolean {
  const id = selectedId();
  if (!id) return false;
  usePageEditorStore.getState().removeNode(id);
  return true;
}

/** The clipboard text of the selected node, or null when nothing is selected. */
export function copySelectedText(): string | null {
  const node = selectedNode();
  return node ? serializeNode(node) : null;
}

/**
 * Pastes clipboard text as a node. A selected container takes it as its last child; any other
 * selected node gets it as its next sibling; with no selection it goes to the end of the page.
 * Text that is not one of our nodes is ignored.
 * @returns the pasted node's id, or null
 */
export function pasteText(text: string): string | null {
  const node = parseNodeText(text);
  if (!node) return null;

  const store = usePageEditorStore.getState();
  const anchorId = store.selectedNodeId;
  if (!anchorId) {
    store.addNode(null, node);
  } else {
    pasteAround(anchorId, node);
  }
  usePageEditorStore.getState().selectNode(node.id);
  return node.id;
}

function pasteAround(anchorId: string, node: PageNode): void {
  const store = usePageEditorStore.getState();
  const anchor = findNode(store.nodesJson, anchorId);
  if (!anchor) {
    store.addNode(null, node);
    return;
  }

  // A slot node (an icon, a section) pastes next to the node that holds it
  const slot = store.getSlotInfo(anchorId);
  if (slot) {
    pasteAround(slot.parentId, node);
    return;
  }

  if (canHoldChildren(anchor.type)) {
    store.addNode(anchor.id, node);
    return;
  }

  const parentId = parentIdOf(store.nodesJson, anchorId);
  const index = store.getNodeIndex(anchorId);
  store.addNode(parentId, node, index + 1);
}

/** Selects the node that holds the selection (the parent). False when there is none. */
export function selectParent(): boolean {
  const id = selectedId();
  if (!id) return false;
  const parentId = parentIdOf(usePageEditorStore.getState().nodesJson, id);
  if (!parentId) return false;
  selectNodeById(parentId);
  return true;
}

/** Selects the first child of the selection. False when it has none. */
export function selectFirstChild(): boolean {
  const id = selectedId();
  if (!id) return false;
  const childId = firstChildIdOf(usePageEditorStore.getState().nodesJson, id);
  if (!childId) return false;
  selectNodeById(childId);
  return true;
}

/** Selects the node before (step -1) or after (step 1) the selection, in tree order. */
export function selectNeighbor(step: 1 | -1): boolean {
  const state = usePageEditorStore.getState();
  if (!state.selectedNodeId) {
    const first = step > 0 ? state.nodesJson[0] : state.nodesJson[state.nodesJson.length - 1];
    if (!first) return false;
    selectNodeById(first.id);
    return true;
  }
  const nextId = neighborId(state.nodesJson, state.selectedNodeId, step);
  if (!nextId) return false;
  selectNodeById(nextId);
  return true;
}

/**
 * Escape: selects the parent of the selection, or clears the selection at the top.
 * @returns the id that is selected afterwards, or null
 */
export function escapeSelection(): string | null {
  if (selectParent()) return selectedId();
  selectNodeById(null);
  return null;
}

/** Wraps the selected node in a new container of this type, and selects the container. */
export function wrapSelected(type: WrapperType): string | null {
  const id = selectedId();
  if (!id) return null;
  return usePageEditorStore.getState().wrapNode(id, createNodeWithDefaults(type));
}

/** Replaces the selected container with its children. False when there is nothing to unwrap. */
export function unwrapSelected(): boolean {
  const id = selectedId();
  if (!id) return false;
  return usePageEditorStore.getState().unwrapNode(id) !== null;
}

/** Moves the selected node one place among its siblings. */
export function moveSelected(step: 1 | -1): boolean {
  const id = selectedId();
  if (!id) return false;
  return usePageEditorStore.getState().moveNodeBy(id, step);
}
