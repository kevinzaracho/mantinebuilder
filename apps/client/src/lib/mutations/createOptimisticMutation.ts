import { useMutation, useQueryClient } from "@tanstack/react-query";

/**
 * Options for creating an optimistic mutation
 */
interface OptimisticMutationOptions<TData, TVariables, TQueryData> {
  /**
   * The mutation function that calls the API
   */
  mutationFn: (variables: TVariables) => Promise<TData>;

  /**
   * The query key to update optimistically
   */
  queryKey: readonly unknown[];

  /**
   * Function to update the query data optimistically before the mutation completes
   * @param old - The current query data
   * @param variables - The mutation variables
   * @returns The new optimistic query data
   */
  updateQueryData: (old: TQueryData | undefined, variables: TVariables) => TQueryData;

  /**
   * Optional function to update the query data after a successful mutation
   * Useful for replacing temp IDs with real IDs from the server response
   * @param old - The current query data (includes optimistic update)
   * @param data - The server response
   * @param variables - The mutation variables
   * @returns The updated query data
   */
  onSuccessUpdate?: (old: TQueryData | undefined, data: TData, variables: TVariables) => TQueryData;

  /**
   * Whether to invalidate the query after the mutation settles (success or error)
   * Default: true
   */
  invalidateOnSettled?: boolean;
}

/**
 * Context returned by onMutate for use in onError rollback
 */
interface OptimisticMutationContext<TQueryData> {
  previousData: TQueryData | undefined;
}

/**
 * Creates an optimistic mutation hook with automatic rollback on error
 *
 * This helper provides:
 * - Automatic cancellation of in-flight queries before updating
 * - Optimistic cache updates before the mutation completes
 * - Automatic rollback on error
 * - Optional post-success cache update (e.g., to replace temp IDs)
 * - Query invalidation on settle
 *
 * @example
 * ```tsx
 * const mutation = useOptimisticMutation({
 *   mutationFn: ({ projectId, name }) =>
 *     apiPut("/projects/rename", { projectId, name }),
 *   queryKey: queryKeys.projects.list(),
 *   updateQueryData: (old = [], { projectId, name }) =>
 *     old.map(p => p.id === projectId ? { ...p, name } : p),
 * });
 *
 * // Use the mutation
 * mutation.mutate({ projectId: "123", name: "New Name" });
 * ```
 */
export function useOptimisticMutation<TData, TVariables, TQueryData>({
  mutationFn,
  queryKey,
  updateQueryData,
  onSuccessUpdate,
  invalidateOnSettled = true,
}: OptimisticMutationOptions<TData, TVariables, TQueryData>) {
  const queryClient = useQueryClient();

  return useMutation<TData, Error, TVariables, OptimisticMutationContext<TQueryData>>({
    mutationFn,

    onMutate: async (variables) => {
      // Cancel any outgoing refetches to prevent race conditions
      await queryClient.cancelQueries({ queryKey });

      // Snapshot the previous value
      const previousData = queryClient.getQueryData<TQueryData>(queryKey);

      // Optimistically update to the new value
      queryClient.setQueryData<TQueryData>(queryKey, (old) => updateQueryData(old, variables));

      // Return a context object with the snapshotted value
      return { previousData };
    },

    onError: (_err, _variables, context) => {
      // Rollback to the previous value on error
      if (context?.previousData !== undefined) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },

    onSuccess: (data, variables, _context) => {
      // Optionally update cache with server response (e.g., replace temp IDs)
      if (onSuccessUpdate) {
        queryClient.setQueryData<TQueryData>(queryKey, (old) =>
          onSuccessUpdate(old, data, variables),
        );
      }
    },

    onSettled: () => {
      // Invalidate to ensure cache is in sync with server
      if (invalidateOnSettled) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

/**
 * Helper to generate a temporary ID for optimistic creates
 * The temp ID is prefixed to distinguish it from real server IDs
 */
export function generateTempId(): string {
  return `temp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Helper to check if an ID is a temporary optimistic ID
 */
export function isTempId(id: string): boolean {
  return id.startsWith("temp_");
}
