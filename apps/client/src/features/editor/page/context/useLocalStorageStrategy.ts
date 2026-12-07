import { useMemo } from "react";
import { useQueryLocalPage, useMutationUpdateLocalPage } from "@lib/storage";
import type { PageEditorStorageStrategy, SavePageParams } from "./types";

/**
 * Hook that creates a storage strategy for local/guest pages
 * Uses IndexedDB to fetch and save page data
 */
export function useLocalStorageStrategy(
  pageId: string | null,
  projectId: string | null,
): PageEditorStorageStrategy {
  const { data: pageData, isPending, isError, error } = useQueryLocalPage(projectId, pageId);
  const updatePageMutation = useMutationUpdateLocalPage();

  return useMemo<PageEditorStorageStrategy>(
    () => ({
      query: {
        data: pageData
          ? {
              id: pageData.id,
              name: pageData.name,
              nodesJson: pageData.nodesJson,
              settings: pageData.settings as
                | import("@shared/schemas").PageSettings
                | null
                | undefined,
            }
          : undefined,
        isPending,
        isError,
        error: error instanceof Error ? error : null,
      },
      savePage: async (params: SavePageParams) => {
        await updatePageMutation.mutateAsync({
          projectId: params.projectId,
          pageId: params.pageId,
          data: {
            nodesJson: params.nodesJson,
            settings: params.settings,
          },
        });
      },
      preserveLocalParam: true,
      autosave: true,
    }),
    [pageData, isPending, isError, error, updatePageMutation],
  );
}
