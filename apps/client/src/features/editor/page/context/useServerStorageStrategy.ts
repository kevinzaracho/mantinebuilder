import { useMemo } from "react";
import { useQueryPageDetails } from "@features/pages/api/queryPageDetails";
import { useMutationUpdatePage } from "@features/pages/api/mutationsPages";
import type { PageEditorStorageStrategy, SavePageParams } from "./types";

/**
 * Hook that creates a storage strategy for server-based pages
 * Uses the REST API to fetch and save page data
 *
 * Note: projectId is not needed for server queries as the pageId is sufficient,
 * but we keep the parameter for API consistency with useLocalStorageStrategy.
 */
export function useServerStorageStrategy(
  pageId: string | null,
  _projectId: string | null,
): PageEditorStorageStrategy {
  const { queryPageDetails } = useQueryPageDetails({ pageId });
  const updatePageMutation = useMutationUpdatePage();

  return useMemo<PageEditorStorageStrategy>(
    () => ({
      query: {
        data: queryPageDetails.data
          ? {
              id: queryPageDetails.data.id,
              name: queryPageDetails.data.name,
              nodesJson: queryPageDetails.data.nodesJson,
              settings: queryPageDetails.data.settings as
                | import("@shared/schemas").PageSettings
                | null
                | undefined,
            }
          : undefined,
        isPending: queryPageDetails.isPending,
        isError: queryPageDetails.isError,
        error: queryPageDetails.error instanceof Error ? queryPageDetails.error : null,
      },
      savePage: async (params: SavePageParams) => {
        await updatePageMutation.mutateAsync({
          pageId: params.pageId,
          nodesJson: params.nodesJson,
          settings: params.settings ?? undefined,
          projectId: params.projectId,
        });
      },
      preserveLocalParam: false,
    }),
    [
      queryPageDetails.data,
      queryPageDetails.isPending,
      queryPageDetails.isError,
      queryPageDetails.error,
      updatePageMutation,
    ],
  );
}
