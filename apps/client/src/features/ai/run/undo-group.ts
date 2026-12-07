/**
 * One AI run is one undo step. While the run is open, zundo does not record the editor's changes
 * (`pause`). When the run ends, the state from before the run is pushed as a single history entry
 * (`resume` plus one entry), so a single Undo reverts the whole run.
 */

import type { StoreApi } from "zustand";
import type { TemporalState } from "zundo";

export interface UndoGroup {
  /** Ends the group. `changed` says whether the document differs from the start. Idempotent. */
  close(changed: boolean): void;
}

/**
 * Opens an undo group on a zundo temporal store. `snapshot` returns the tracked part of the state
 * (the same shape as the store's `partialize`), taken now, as the entry the group pushes.
 */
export function openUndoGroup<T>(
  temporal: StoreApi<TemporalState<T>>,
  snapshot: () => T,
  limit = 50,
): UndoGroup {
  const before = snapshot();
  const wasTracking = temporal.getState().isTracking;
  temporal.getState().pause();
  let closed = false;
  return {
    close(changed) {
      if (closed) return;
      closed = true;
      if (wasTracking) temporal.getState().resume();
      if (!changed) return;
      temporal.setState((state) => ({
        pastStates: [...state.pastStates, before].slice(-limit),
        futureStates: [],
      }));
    },
  };
}
