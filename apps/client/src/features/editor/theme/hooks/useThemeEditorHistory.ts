/**
 * Hook for Undo/Redo functionality in the Theme Editor
 *
 * Uses zundo temporal middleware to provide time-travel capabilities.
 * Only tracks changes to themeData.
 */

import { useCallback } from "react";
import { useStoreWithEqualityFn } from "zustand/traditional";
import type { TemporalState } from "zundo";
import { useThemeEditorStore, TrackedThemeEditorState } from "../store/themeEditorStore";

/**
 * Hook to access temporal store with reactive updates
 */
function useTemporalStore<T>(
  selector: (state: TemporalState<TrackedThemeEditorState>) => T,
  equality?: (a: T, b: T) => boolean,
): T {
  return useStoreWithEqualityFn(useThemeEditorStore.temporal, selector, equality);
}

/**
 * Hook to enable undo/redo functionality in the theme editor
 *
 * @returns Object with undo/redo functions and state
 */
export function useThemeEditorHistory() {
  // Get reactive state from temporal store
  const pastStates = useTemporalStore((state) => state.pastStates);
  const futureStates = useTemporalStore((state) => state.futureStates);

  // Get non-reactive functions from temporal store
  const temporalStore = useThemeEditorStore.temporal.getState();

  const canUndo = pastStates.length > 0;
  const canRedo = futureStates.length > 0;

  const undo = useCallback(() => {
    if (pastStates.length > 0) {
      temporalStore.undo();
      // Check if we're back to the saved state
      const store = useThemeEditorStore.getState();
      const isDirty = store.checkDirtyState();
      store.setDirty(isDirty);
    }
  }, [pastStates.length, temporalStore]);

  const redo = useCallback(() => {
    if (futureStates.length > 0) {
      temporalStore.redo();
      // Check if we're back to the saved state
      const store = useThemeEditorStore.getState();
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
    /** Clear all history */
    clearHistory,
    /** Number of past states available */
    historyLength: pastStates.length,
    /** Number of future states available */
    futureLength: futureStates.length,
  };
}

/**
 * Hook to get just the undo/redo state (for display purposes)
 */
export function useThemeEditorHistoryState() {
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
 */
export function getThemeEditorTemporalStore() {
  return useThemeEditorStore.temporal.getState();
}
