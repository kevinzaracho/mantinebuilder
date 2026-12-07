import { useQuery } from "@tanstack/react-query";
import type { PageDetailsResponse } from "@shared/types";
import { apiGet, buildQueryString } from "@lib/api/api-client";
import { migrateSavedNodesJson } from "@shared/migrations";

/**
 * Query hook to fetch a single page's details
 */
export function useQueryPageDetails({ pageId }: { pageId: string | null }) {
  const queryPageDetails = useQuery({
    enabled: !!pageId && pageId.length > 0,
    queryKey: ["page", pageId],
    queryFn: async ({ signal }) => {
      const page = await apiGet<PageDetailsResponse>(
        `/pages/get${buildQueryString({ pageId: pageId! })}`,
        { signal },
      );
      return { ...page, nodesJson: migrateSavedNodesJson(page.nodesJson) };
    },
    // Prevent automatic refetches while editing to avoid overwriting local changes
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });

  return { queryPageDetails };
}
