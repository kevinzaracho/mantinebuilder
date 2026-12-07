/**
 * API hooks for Theme History
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { GetThemeHistoryResponse, RestoreThemeResponse } from "@shared/types";
import { apiGet, apiPost } from "@lib/api/api-client";

/**
 * Query hook to fetch theme history
 */
export function useQueryThemeHistory(themeId: string | undefined) {
  return useQuery({
    queryKey: ["theme-history", themeId],
    queryFn: async () => {
      if (!themeId) throw new Error("Theme ID is required");
      return apiGet<GetThemeHistoryResponse>(`/projects/themes/history?themeId=${themeId}`);
    },
    enabled: !!themeId,
    staleTime: 0, // Always refetch when component mounts
    gcTime: 0, // Don't cache (garbage collect immediately)
  });
}

/**
 * Mutation hook to restore a theme to a previous version
 */
export function useMutationRestoreThemeHistory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ themeId, historyId }: { themeId: string; historyId: string }) => {
      return apiPost<RestoreThemeResponse>("/projects/themes/history/restore", {
        themeId,
        historyId,
      });
    },
    onSuccess: (_, variables) => {
      // Invalidate theme details to refetch the restored content
      void queryClient.invalidateQueries({
        queryKey: ["theme", variables.themeId],
      });
      // Also invalidate the theme editor query
      void queryClient.invalidateQueries({
        queryKey: ["theme-editor", variables.themeId],
      });
      // Invalidate history to show the new entry
      void queryClient.invalidateQueries({
        queryKey: ["theme-history", variables.themeId],
      });
    },
  });
}
