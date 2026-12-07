/**
 * Runs one editor action (from a key, or from a menu). Returns whether the action was handled, so
 * the keyboard only prevents the browser's default when the editor really did something: Cmd+C
 * with a node selected is ours, Cmd+C in a text field is not.
 */

import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useAiConversationStore } from "@features/ai/store/ai-conversation-store";
import { useEditorLayoutStore } from "../layout/editor-layout-store";
import { useCanvasViewStore } from "../layout/canvas-view-store";
import { findNode, isTextType } from "./tree-nav";
import { isEditAction, type EditorAction } from "./keyboard-map";
import {
  deleteSelected,
  duplicateSelected,
  escapeSelection,
  moveSelected,
  selectFirstChild,
  selectNeighbor,
  selectParent,
  unwrapSelected,
  wrapSelected,
} from "./commands";

export interface EditorActionContext {
  undo: () => void;
  redo: () => void;
  /** Saves the page through REST (the fallback when the room is offline) */
  save: () => void;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  isSaving: boolean;
  /** A viewer, or a page not loaded yet: nothing that changes the page runs */
  readOnly: boolean;
}

/** Opens the AI panel on its composer (Mod+J) */
export function openAiPanel(): void {
  useEditorLayoutStore.getState().setRightOpen(true);
  const ai = useAiConversationStore.getState();
  ai.setPanelTab("ai");
  ai.requestFocus();
}

function startTextEdit(nodeId: string): boolean {
  const node = findNode(usePageEditorStore.getState().nodesJson, nodeId);
  if (!node || !isTextType(node.type)) return false;
  return useCanvasViewStore.getState().beginTextEdit(nodeId);
}

/**
 * Runs an action. Copy, cut and paste are left to the browser's own clipboard events, which the
 * editor answers (so they return false here).
 */
export function runEditorAction(action: EditorAction, context: EditorActionContext): boolean {
  if (context.readOnly && isEditAction(action)) return false;

  const view = useCanvasViewStore.getState();
  switch (action) {
    case "undo":
      if (!context.canUndo) return false;
      context.undo();
      return true;
    case "redo":
      if (!context.canRedo) return false;
      context.redo();
      return true;
    case "save":
      if (context.isDirty && !context.isSaving) context.save();
      return true;

    case "delete":
      return deleteSelected();
    case "duplicate":
      return duplicateSelected() !== null;
    case "moveUp":
      return moveSelected(-1);
    case "moveDown":
      return moveSelected(1);
    case "wrapGroup":
      return wrapSelected("Group") !== null;
    case "unwrap":
      return unwrapSelected();

    case "copy":
    case "cut":
    case "paste":
      return false;

    case "escape":
      if (view.contextMenu) return false;
      escapeSelection();
      return true;
    case "enter": {
      const selectedId = usePageEditorStore.getState().selectedNodeId;
      if (!selectedId) return false;
      if (selectFirstChild()) return true;
      return context.readOnly ? false : startTextEdit(selectedId);
    }
    case "selectPrevious":
      return selectNeighbor(-1);
    case "selectNext":
      return selectNeighbor(1);
    case "selectParent":
      return selectParent();
    case "selectFirstChild":
      return selectFirstChild();

    case "zoomIn":
      view.zoomStep(1);
      return true;
    case "zoomOut":
      view.zoomStep(-1);
      return true;
    case "zoomReset":
      view.resetZoom();
      return true;
    case "zoomFit":
      view.fit();
      return true;
    case "pan":
      view.setPanning(true);
      return true;
    case "panEnd":
      view.setPanning(false);
      return true;

    case "togglePanels":
      useEditorLayoutStore.getState().togglePanels();
      return true;
    case "toggleAi":
      openAiPanel();
      return true;
  }
}
