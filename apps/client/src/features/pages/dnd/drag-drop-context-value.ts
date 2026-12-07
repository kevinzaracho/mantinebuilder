/**
 * Drag and Drop Context Value Types and Context
 *
 * Separated from DragDropContext.tsx to fix fast-refresh warning.
 * Fast refresh requires files to only export components, not contexts.
 */

import { createContext } from "react";
import type { DropPosition } from "./drag-drop-utils";

/**
 * Drag and drop state
 */
export interface DragDropState {
  /** ID of the node currently being dragged */
  draggingNodeId: string | null;
  /** ID of the current drop target node */
  dropTargetId: string | null;
  /** Position relative to drop target */
  dropPosition: DropPosition | null;
  /** Whether the current drop is valid */
  isValidDrop: boolean;
  /** Error message if drop is invalid */
  errorMessage: string | null;
}

/**
 * Drag and drop context value
 */
export interface DragDropContextValue extends DragDropState {
  /** Start dragging a node */
  startDrag: (nodeId: string) => void;
  /** Update drop target during drag */
  updateDropTarget: (
    targetNodeId: string | null,
    mouseY: number,
    targetRect: DOMRect | null,
  ) => void;
  /** Execute the drop operation */
  executeDrop: () => void;
  /** Cancel dragging */
  cancelDrag: () => void;
  /** Check if a specific node is the drag source */
  isDragSource: (nodeId: string) => boolean;
  /** Check if a specific node is a valid drop target */
  isDropTarget: (nodeId: string) => boolean;
  /** Check if a specific node shows invalid state */
  isInvalidTarget: (nodeId: string) => boolean;
}

export const DragDropContext = createContext<DragDropContextValue | null>(null);
