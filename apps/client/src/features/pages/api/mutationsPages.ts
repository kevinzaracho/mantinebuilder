import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  CreatePageResponse,
  UpdatePageResponse,
  DuplicatePageResponse,
  PageSummary,
  PageDetailsResponse,
} from "@shared/types";
import type { PageNode, PageSettings } from "@shared/schemas";
import type { WithOptimisticFlag } from "@shared/types/optimistic";
import { apiPost, apiPut, apiDelete } from "@lib/api/api-client";
import { generateTempId } from "@lib/mutations/createOptimisticMutation";

// Type alias for optimistic page items
type OptimisticPageSummary = WithOptimisticFlag<PageSummary>;

/**
 * Mutation hook to create a new page
 *
 * Uses optimistic updates with temporary ID:
 * - Immediately adds page to list with temp ID
 * - On success: replaces temp ID with real server ID
 * - On error: removes the optimistic item
 */
export function useMutationCreatePage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      projectId,
      name,
      nodesJson,
    }: {
      projectId: string;
      name: string;
      nodesJson?: PageNode[];
    }) => {
      return apiPost<CreatePageResponse>("/pages/new", {
        projectId,
        name,
        nodesJson,
      });
    },

    onMutate: async ({ projectId, name }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["pages", projectId] });

      // Snapshot previous value
      const previousPages = queryClient.getQueryData<PageSummary[]>(["pages", projectId]);

      // Generate temporary ID
      const tempId = generateTempId();

      // Create optimistic page
      const optimisticPage: OptimisticPageSummary = {
        id: tempId,
        name,
        updatedAt: new Date().toISOString(),
        _isOptimistic: true,
        _tempId: tempId,
      };

      // Add optimistic page to list
      queryClient.setQueryData<OptimisticPageSummary[]>(["pages", projectId], (old = []) => [
        optimisticPage,
        ...old,
      ]);

      return { previousPages, tempId, projectId };
    },

    onError: (_error, variables, context) => {
      // Rollback to previous state
      if (context?.previousPages) {
        queryClient.setQueryData(["pages", variables.projectId], context.previousPages);
      }
    },

    onSuccess: (data, variables, context) => {
      // Replace optimistic item with real data
      queryClient.setQueryData<PageSummary[]>(["pages", variables.projectId], (old = []) =>
        old.map((page) =>
          "_tempId" in page && page._tempId === context?.tempId
            ? {
                id: data.id,
                name: data.name,
                updatedAt: new Date().toISOString(),
              }
            : page,
        ),
      );
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["pages", variables.projectId],
      });
    },
  });
}

/**
 * Mutation hook to update a page (rename or content)
 *
 * Uses optimistic updates:
 * - Immediately updates page details cache with new name/nodesJson/settings
 * - Immediately updates page name in list cache (for rename)
 * - On error: rolls back to previous values
 * - On settled: invalidates list to sync with server (but NOT page details to avoid flickering)
 */
export function useMutationUpdatePage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      pageId,
      name,
      nodesJson,
      settings,
    }: {
      pageId: string;
      name?: string;
      nodesJson?: PageNode[];
      settings?: PageSettings;
      projectId?: string; // For cache invalidation
    }) => {
      return apiPut<UpdatePageResponse>("/pages/update", {
        pageId,
        name,
        nodesJson,
        settings,
      });
    },

    onMutate: async ({ pageId, name, nodesJson, settings, projectId }) => {
      // Cancel outgoing refetches to prevent race conditions
      const cancelPromises = [queryClient.cancelQueries({ queryKey: ["page", pageId] })];
      if (projectId) {
        cancelPromises.push(queryClient.cancelQueries({ queryKey: ["pages", projectId] }));
      }
      await Promise.all(cancelPromises);

      // Snapshot previous values for rollback
      const previousDetails = queryClient.getQueryData<PageDetailsResponse>(["page", pageId]);
      const previousList = projectId
        ? queryClient.getQueryData<PageSummary[]>(["pages", projectId])
        : undefined;

      // Optimistically update page details with all provided fields
      if (previousDetails) {
        queryClient.setQueryData<PageDetailsResponse>(["page", pageId], {
          ...previousDetails,
          ...(name !== undefined && { name }),
          ...(nodesJson !== undefined && { nodesJson }),
          ...(settings !== undefined && { settings }),
          updatedAt: new Date().toISOString(),
        });
      }

      // Optimistically update pages list (only name is shown in list)
      if (previousList && projectId && name !== undefined) {
        queryClient.setQueryData<PageSummary[]>(
          ["pages", projectId],
          previousList.map((page) =>
            page.id === pageId ? { ...page, name, updatedAt: new Date().toISOString() } : page,
          ),
        );
      }

      return { previousList, previousDetails, pageId, projectId };
    },

    onError: (_error, _variables, context) => {
      // Rollback to previous state
      if (context?.previousDetails) {
        queryClient.setQueryData(["page", context.pageId], context.previousDetails);
      }
      if (context?.previousList && context.projectId) {
        queryClient.setQueryData(["pages", context.projectId], context.previousList);
      }
    },

    onSettled: (_, __, variables) => {
      // Only invalidate the pages list to sync timestamps
      // Do NOT invalidate page details - we already have the correct data from optimistic update
      // This prevents the flickering issue where old data briefly appears during refetch
      if (variables.projectId) {
        void queryClient.invalidateQueries({
          queryKey: ["pages", variables.projectId],
        });
      }
    },
  });
}

/**
 * Mutation hook to rename a page (alias for update)
 */
export function useMutationRenamePage() {
  return useMutationUpdatePage();
}

/**
 * Mutation hook to delete a page
 *
 * Uses optimistic updates:
 * - Immediately removes page from list
 * - On error: restores the page to the list
 * - On settled: invalidates to sync with server
 */
export function useMutationDeletePage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      pageId,
    }: {
      pageId: string;
      projectId?: string; // For cache invalidation
    }) => {
      return apiDelete("/pages/delete", { pageId });
    },

    onMutate: async ({ pageId, projectId }) => {
      if (!projectId) {
        return { previousList: undefined, deletedPage: undefined };
      }

      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["pages", projectId] });

      // Snapshot previous value
      const previousList = queryClient.getQueryData<PageSummary[]>(["pages", projectId]);

      // Find the page being deleted (for potential restore)
      const deletedPage = previousList?.find((p) => p.id === pageId);

      // Optimistically remove page from list
      queryClient.setQueryData<PageSummary[]>(["pages", projectId], (old = []) =>
        old.filter((page) => page.id !== pageId),
      );

      return { previousList, deletedPage, projectId };
    },

    onError: (_error, _variables, context) => {
      // Rollback to previous state
      if (context?.previousList && context.projectId) {
        queryClient.setQueryData(["pages", context.projectId], context.previousList);
      }
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["page", variables.pageId],
      });
      if (variables.projectId) {
        void queryClient.invalidateQueries({
          queryKey: ["pages", variables.projectId],
        });
      }
    },
  });
}

/**
 * Mutation hook to duplicate a page
 *
 * Creates a copy of an existing page with all its content.
 * On success: invalidates pages list to show the new page.
 */
export function useMutationDuplicatePage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ pageId, name }: { pageId: string; name?: string; projectId?: string }) => {
      return apiPost<DuplicatePageResponse>("/pages/duplicate", {
        pageId,
        name,
      });
    },

    onSettled: (_, __, variables) => {
      if (variables.projectId) {
        void queryClient.invalidateQueries({
          queryKey: ["pages", variables.projectId],
        });
      }
    },
  });
}

/**
 * Mutation hook to set/remove a project's home page
 */
export function useMutationSetHomePage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ projectId, pageId }: { projectId: string; pageId: string | null }) => {
      return apiPut<{ homePageId: string | null }>("/projects/set-home", {
        projectId,
        pageId,
      });
    },

    onMutate: async ({ projectId, pageId }) => {
      await queryClient.cancelQueries({
        queryKey: ["project-details", projectId],
      });

      const previousDetails = queryClient.getQueryData<import("@shared/types").ProjectDetails>([
        "project-details",
        projectId,
      ]);

      if (previousDetails) {
        queryClient.setQueryData(["project-details", projectId], {
          ...previousDetails,
          homePageId: pageId,
        });
      }

      return { previousDetails, projectId };
    },

    onError: (_error, _variables, context) => {
      if (context?.previousDetails) {
        queryClient.setQueryData(["project-details", context.projectId], context.previousDetails);
      }
    },

    onSettled: (_, __, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["project-details", variables.projectId],
      });
    },
  });
}
