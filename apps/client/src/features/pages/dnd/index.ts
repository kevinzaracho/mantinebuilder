/**
 * Drag and Drop Module
 *
 * Exports all drag and drop related functionality.
 */

// Context and Provider
export { DragDropProvider } from "./DragDropContext";
export type { DragDropState, DragDropContextValue } from "./DragDropContext";

// Hooks (separate file for Fast Refresh)
export { useDragDrop, useDragDropOptional } from "./useDragDrop";

// Utils
export {
  canMoveNode,
  findNodeById,
  findParentNode,
  isDescendantOf,
  getNodeIndex,
  getSiblings,
  calculateDropPosition,
  getDropTargetInfo,
  getNodeDepth,
} from "./drag-drop-utils";
export type { MoveValidation, DropPosition } from "./drag-drop-utils";

// Nesting Rules
export {
  requiredParent,
  allowedChildren,
  noChildren,
  getNestingErrorMessage,
} from "./component-nesting-rules";

// Components
export { DropIndicator } from "./DropIndicator";
