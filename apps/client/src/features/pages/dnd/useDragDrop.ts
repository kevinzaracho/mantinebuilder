/**
 * Drag and Drop Hooks
 *
 * Hooks for accessing drag and drop context.
 * Separated from DragDropContext.tsx for Fast Refresh compatibility.
 */

import { useContext } from "react";
import { DragDropContext, type DragDropContextValue } from "./DragDropContext";

/**
 * Hook to access drag and drop context
 * @throws Error if used outside of DragDropProvider
 */
export function useDragDrop(): DragDropContextValue {
  const context = useContext(DragDropContext);
  if (!context) {
    throw new Error("useDragDrop must be used within a DragDropProvider");
  }
  return context;
}

/**
 * Hook to check if drag and drop is available (for optional usage)
 * Returns null if not within a DragDropProvider
 */
export function useDragDropOptional(): DragDropContextValue | null {
  return useContext(DragDropContext);
}
