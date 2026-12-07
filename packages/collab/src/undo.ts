/**
 * Rebases stored undo snapshots over remote ops, so that undo and redo only revert the local
 * user's own changes. Pure: returns a new array, never mutates `snapshots`.
 */
export function rebaseSnapshots<D, O>(
  snapshots: readonly D[],
  ops: readonly O[],
  apply: (doc: D, op: O) => D,
): D[] {
  if (ops.length === 0) return [...snapshots];
  return snapshots.map((snapshot) => ops.reduce((doc, op) => apply(doc, op), snapshot));
}
