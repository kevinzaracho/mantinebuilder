/**
 * API hooks for Page History
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { GetPageHistoryResponse, RestorePageResponse } from "@shared/types";
import { apiGet, apiPost } from "@lib/api/api-client";

/**
 * Query hook to fetch page history
 */
export function useQueryPageHistory(pageId: string | undefined) {
  return useQuery({
    queryKey: ["page-history", pageId],
    queryFn: async () => {
      if (!pageId) throw new Error("Page ID is required");
      return apiGet<GetPageHistoryResponse>(`/pages/history?pageId=${pageId}`);
    },
    enabled: !!pageId,
    staleTime: 0, // Always refetch when component mounts
    gcTime: 0, // Don't cache (garbage collect immediately)
  });
}

/**
 * Mutation hook to restore a page to a previous version
 */
export function useMutationRestorePageHistory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ pageId, historyId }: { pageId: string; historyId: string }) => {
      return apiPost<RestorePageResponse>("/pages/history/restore", {
        pageId,
        historyId,
      });
    },
    onSuccess: (_, variables) => {
      // Invalidate page details to refetch the restored content
      void queryClient.invalidateQueries({
        queryKey: ["page", variables.pageId],
      });
      // Invalidate history to show the new entry
      void queryClient.invalidateQueries({
        queryKey: ["page-history", variables.pageId],
      });
    },
  });
}
