import { QueryClient } from "@tanstack/react-query";

/**
 * Configured QueryClient with sensible defaults
 *
 * - staleTime: 1 minute - data considered fresh for 1 minute
 * - gcTime: 5 minutes - garbage collection after 5 minutes
 * - retry: 1 - only retry once on failure
 * - refetchOnWindowFocus: false - don't refetch when window gains focus
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      gcTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0, // Don't retry mutations
    },
  },
});
