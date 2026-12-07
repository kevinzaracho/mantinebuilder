import { useQuery } from "@tanstack/react-query";
import type { PageSummary } from "@shared/types";
import { apiGet, buildQueryString } from "@lib/api/api-client";

/**
 * Query hook to fetch all pages for a project
 */
export function useQueryPages({ projectId }: { projectId: string }) {
  const queryPages = useQuery({
    enabled: projectId.length > 0,
    queryKey: ["pages", projectId],
    queryFn: async ({ signal }) => {
      return apiGet<PageSummary[]>(`/pages/list${buildQueryString({ projectId })}`, { signal });
    },
  });

  return { queryPages };
}
