/**
 * Hook for Undo/Redo functionality in the Page Editor
 *
 * Uses zundo temporal middleware to provide time-travel capabilities.
 * Only tracks changes to nodesJson and canvasSettings.
 */

import { useCallback } from "react";
import { useStoreWithEqualityFn } from "zustand/traditional";
import type { TemporalState } from "zundo";
import { usePageEditorStore, TrackedPageEditorState } from "./pageEditorStore";

/**
 * Hook to access temporal store with reactive updates
 * This makes pastStates and futureStates reactive for UI updates
 */
function useTemporalStore<T>(
  selector: (state: TemporalState<TrackedPageEditorState>) => T,
  equality?: (a: T, b: T) => boolean,
): T {
  return useStoreWithEqualityFn(usePageEditorStore.temporal, selector, equality);
}

/**
 * Hook to enable undo/redo functionality in the page editor
 *
 * @returns Object with undo/redo functions and state
 *
 * @example
 * ```tsx
 * const { undo, redo, canUndo, canRedo } = usePageEditorHistory();
 *
 * return (
 *   <>
 *     <button onClick={undo} disabled={!canUndo}>Undo</button>
 *     <button onClick={redo} disabled={!canRedo}>Redo</button>
 *   </>
 * );
 * ```
 */
export function usePageEditorHistory() {
  // Get reactive state from temporal store
  const pastStates = useTemporalStore((state) => state.pastStates);
  const futureStates = useTemporalStore((state) => state.futureStates);

  // Get non-reactive functions from temporal store
  const temporalStore = usePageEditorStore.temporal.getState();

  const canUndo = pastStates.length > 0;
  const canRedo = futureStates.length > 0;

  const undo = useCallback(() => {
    if (pastStates.length > 0) {
      temporalStore.undo();
      // Check if we're back to the saved state
      const store = usePageEditorStore.getState();
      const isDirty = store.checkDirtyState();
      store.setDirty(isDirty);
    }
  }, [pastStates.length, temporalStore]);

  const redo = useCallback(() => {
    if (futureStates.length > 0) {
      temporalStore.redo();
      // Check if we're back to the saved state
      const store = usePageEditorStore.getState();
      const isDirty = store.checkDirtyState();
      store.setDirty(isDirty);
    }
  }, [futureStates.length, temporalStore]);

  const clearHistory = useCallback(() => {
    temporalStore.clear();
  }, [temporalStore]);

  return {
    /** Undo the last action */
    undo,
    /** Redo the last undone action */
    redo,
    /** Whether there are actions to undo */
    canUndo,
    /** Whether there are actions to redo */
    canRedo,
    /** Clear all history (call after save) */
    clearHistory,
    /** Number of past states available */
    historyLength: pastStates.length,
    /** Number of future states available */
    futureLength: futureStates.length,
  };
}

/**
 * Hook to get just the undo/redo state (for display purposes)
 * More lightweight than usePageEditorHistory if you don't need the functions
 */
export function usePageEditorHistoryState() {
  const pastStates = useTemporalStore((state) => state.pastStates);
  const futureStates = useTemporalStore((state) => state.futureStates);

  return {
    canUndo: pastStates.length > 0,
    canRedo: futureStates.length > 0,
    historyLength: pastStates.length,
    futureLength: futureStates.length,
  };
}

/**
 * Get the temporal store functions directly (non-reactive)
 * Use this for imperative actions outside of React components
 */
export function getPageEditorTemporalStore() {
  return usePageEditorStore.temporal.getState();
}
