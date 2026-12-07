/**
 * Utility types for optimistic updates in React Query
 */

/**
 * Adds optimistic metadata flags to any type
 *
 * @example
 * ```ts
 * type OptimisticProject = WithOptimisticFlag<ProjectListItem>;
 * // Can now use: project._isOptimistic and project._tempId
 * ```
 *
 * Use in UI to show loading indicators:
 * ```tsx
 * {project._isOptimistic && <Loader size="xs" />}
 * ```
 */
export type WithOptimisticFlag<T> = T & {
  /**
   * Whether this item is an optimistic update that hasn't been confirmed by the server
   */
  _isOptimistic?: boolean;

  /**
   * Temporary ID assigned during optimistic create, before server assigns real ID
   */
  _tempId?: string;
};

/**
 * Removes optimistic flags from a type (useful for API payloads)
 */
export type WithoutOptimisticFlag<T> = Omit<T, "_isOptimistic" | "_tempId">;

/**
 * Helper type to check if an object has optimistic flags
 */
export function hasOptimisticFlag<T>(
  item: T | WithOptimisticFlag<T>,
): item is WithOptimisticFlag<T> {
  return (
    typeof item === "object" && item !== null && ("_isOptimistic" in item || "_tempId" in item)
  );
}

/**
 * Helper to check if an item is still pending (optimistic)
 */
export function isOptimistic<T>(item: T | WithOptimisticFlag<T>): boolean {
  return hasOptimisticFlag(item) && item._isOptimistic === true;
}

/**
 * Helper to strip optimistic flags from an object
 */
export function stripOptimisticFlags<T extends object>(item: WithOptimisticFlag<T>): T {
  const { _isOptimistic, _tempId, ...rest } = item;
  return rest as T;
}
