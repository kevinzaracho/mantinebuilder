import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiPost, apiGet, apiDelete, apiPatch } from "@lib/api/api-client";
import type { PageNode, PageSettings } from "@shared/schemas";
import type { WithOptimisticFlag } from "@shared/types/optimistic";
import { generateTempId } from "@lib/mutations/createOptimisticMutation";

// Types for preview responses
export interface PreviewCreateResponse {
  id: string;
  pageName: string;
  createdAt: string;
  expiresAt: string | null;
  isPublic: boolean;
}

export interface PreviewListItem {
  id: string;
  pageName: string;
  sourcePageId: string | null;
  createdAt: string;
  expiresAt: string | null;
  isPublic: boolean;
  viewCount: number;
}

export interface PreviewListResponse {
  items: PreviewListItem[];
  nextCursor?: string | null;
}

// Type alias for optimistic preview items
type OptimisticPreviewListItem = WithOptimisticFlag<PreviewListItem>;

/**
 * Mutation hook to create a preview from an existing page
 *
 * Uses optimistic updates:
 * - Immediately adds preview to list with temp ID
 * - On success: replaces temp ID with real server ID
 * - On error: removes the optimistic item
 */
export function useMutationCreatePreview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      pageId,
      pageName: _pageName,
      expiresAt,
      isPublic = true,
    }: {
      pageId: string;
      pageName?: string;
      expiresAt?: string;
      isPublic?: boolean;
    }) => {
      return apiPost<PreviewCreateResponse>("/preview/create", {
        pageId,
        expiresAt,
        isPublic,
      });
    },

    onMutate: async ({ pageId, pageName, expiresAt, isPublic = true }) => {
      // Cancel outgoing refetches
      await Promise.all([
        queryClient.cancelQueries({
          queryKey: ["previews", "page", pageId],
        }),
        queryClient.cancelQueries({ queryKey: ["previews", "mine"] }),
      ]);

      // Snapshot previous values
      const previousPagePreviews = queryClient.getQueryData<PreviewListResponse>([
        "previews",
        "page",
        pageId,
      ]);
      const previousMyPreviews = queryClient.getQueryData<PreviewListResponse>([
        "previews",
        "mine",
      ]);

      // Generate temporary ID
      const tempId = generateTempId();

      // Create optimistic preview
      const optimisticPreview: OptimisticPreviewListItem = {
        id: tempId,
        pageName: pageName ?? "Preview",
        sourcePageId: pageId,
        createdAt: new Date().toISOString(),
        expiresAt: expiresAt ?? null,
        isPublic,
        viewCount: 0,
        _isOptimistic: true,
        _tempId: tempId,
      };

      // Add optimistic preview to page list
      queryClient.setQueryData<PreviewListResponse>(["previews", "page", pageId], (old) => ({
        items: [optimisticPreview, ...(old?.items ?? [])],
        nextCursor: old?.nextCursor,
      }));

      // Add optimistic preview to my previews list
      queryClient.setQueryData<PreviewListResponse>(["previews", "mine"], (old) => ({
        items: [optimisticPreview, ...(old?.items ?? [])],
        nextCursor: old?.nextCursor,
      }));

      return { previousPagePreviews, previousMyPreviews, tempId, pageId };
    },

    onError: (_error, variables, context) => {
      // Rollback to previous state
      if (context?.previousPagePreviews) {
        queryClient.setQueryData(
          ["previews", "page", variables.pageId],
          context.previousPagePreviews,
        );
      }
      if (context?.previousMyPreviews) {
        queryClient.setQueryData(["previews", "mine"], context.previousMyPreviews);
      }
    },

    onSuccess: (data, variables, context) => {
      // Helper to replace optimistic item with real data
      const replaceOptimistic = (old: PreviewListResponse | undefined): PreviewListResponse => ({
        items: (old?.items ?? []).map((preview) =>
          "_tempId" in preview && preview._tempId === context?.tempId
            ? {
                id: data.id,
                pageName: data.pageName,
                sourcePageId: variables.pageId,
                createdAt: data.createdAt,
                expiresAt: data.expiresAt,
                isPublic: data.isPublic,
                viewCount: 0,
              }
            : preview,
        ),
        nextCursor: old?.nextCursor,
      });

      // Update both caches with real data
      queryClient.setQueryData<PreviewListResponse>(
        ["previews", "page", variables.pageId],
        replaceOptimistic,
      );
      queryClient.setQueryData<PreviewListResponse>(["previews", "mine"], replaceOptimistic);
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["previews", "page", variables.pageId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["previews", "mine"],
      });
    },
  });
}

/**
 * Mutation hook to create a preview from nodes (for unsaved changes)
 *
 * Uses optimistic updates similar to useMutationCreatePreview
 */
export function useMutationCreatePreviewFromNodes() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      nodesJson,
      settings,
      themeJson,
      pageName,
      sourcePageId,
      sourceProjectId,
      expiresAt,
      isPublic = true,
    }: {
      nodesJson: PageNode[];
      settings?: PageSettings;
      themeJson?: Record<string, unknown>;
      pageName: string;
      sourcePageId?: string;
      sourceProjectId?: string;
      expiresAt?: string;
      isPublic?: boolean;
    }) => {
      return apiPost<PreviewCreateResponse>("/preview/create", {
        nodesJson,
        settings,
        themeJson,
        pageName,
        sourcePageId,
        sourceProjectId,
        expiresAt,
        isPublic,
      });
    },

    onMutate: async ({ sourcePageId, pageName, expiresAt, isPublic = true }) => {
      // Generate temporary ID
      const tempId = generateTempId();

      // Snapshot previous values
      const previousPagePreviews = sourcePageId
        ? queryClient.getQueryData<PreviewListResponse>(["previews", "page", sourcePageId])
        : undefined;
      const previousMyPreviews = queryClient.getQueryData<PreviewListResponse>([
        "previews",
        "mine",
      ]);

      // Create optimistic preview
      const optimisticPreview: OptimisticPreviewListItem = {
        id: tempId,
        pageName,
        sourcePageId: sourcePageId ?? null,
        createdAt: new Date().toISOString(),
        expiresAt: expiresAt ?? null,
        isPublic,
        viewCount: 0,
        _isOptimistic: true,
        _tempId: tempId,
      };

      // Add optimistic preview to page list (if sourcePageId provided)
      if (sourcePageId) {
        await queryClient.cancelQueries({
          queryKey: ["previews", "page", sourcePageId],
        });
        queryClient.setQueryData<PreviewListResponse>(
          ["previews", "page", sourcePageId],
          (old) => ({
            items: [optimisticPreview, ...(old?.items ?? [])],
            nextCursor: old?.nextCursor,
          }),
        );
      }

      // Add optimistic preview to my previews list
      await queryClient.cancelQueries({ queryKey: ["previews", "mine"] });
      queryClient.setQueryData<PreviewListResponse>(["previews", "mine"], (old) => ({
        items: [optimisticPreview, ...(old?.items ?? [])],
        nextCursor: old?.nextCursor,
      }));

      return { previousPagePreviews, previousMyPreviews, tempId, sourcePageId };
    },

    onError: (_error, variables, context) => {
      // Rollback to previous state
      if (context?.previousPagePreviews && variables.sourcePageId) {
        queryClient.setQueryData(
          ["previews", "page", variables.sourcePageId],
          context.previousPagePreviews,
        );
      }
      if (context?.previousMyPreviews) {
        queryClient.setQueryData(["previews", "mine"], context.previousMyPreviews);
      }
    },

    onSuccess: (data, variables, context) => {
      // Helper to replace optimistic item with real data
      const replaceOptimistic = (old: PreviewListResponse | undefined): PreviewListResponse => ({
        items: (old?.items ?? []).map((preview) =>
          "_tempId" in preview && preview._tempId === context?.tempId
            ? {
                id: data.id,
                pageName: data.pageName,
                sourcePageId: variables.sourcePageId ?? null,
                createdAt: data.createdAt,
                expiresAt: data.expiresAt,
                isPublic: data.isPublic,
                viewCount: 0,
              }
            : preview,
        ),
        nextCursor: old?.nextCursor,
      });

      // Update caches with real data
      if (variables.sourcePageId) {
        queryClient.setQueryData<PreviewListResponse>(
          ["previews", "page", variables.sourcePageId],
          replaceOptimistic,
        );
      }
      queryClient.setQueryData<PreviewListResponse>(["previews", "mine"], replaceOptimistic);
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server
      if (variables.sourcePageId) {
        void queryClient.invalidateQueries({
          queryKey: ["previews", "page", variables.sourcePageId],
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ["previews", "mine"],
      });
    },
  });
}

/**
 * Query hook to list previews for a specific page
 */
export function useQueryPreviewsByPage(pageId: string | null) {
  return useQuery({
    queryKey: ["previews", "page", pageId],
    queryFn: async () => {
      if (!pageId) return { items: [] };
      return apiGet<PreviewListResponse>(`/preview/list?pageId=${pageId}`);
    },
    enabled: !!pageId,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

/**
 * Query hook to list current user's previews
 */
export function useQueryMyPreviews(limit = 20) {
  return useQuery({
    queryKey: ["previews", "mine", limit],
    queryFn: async () => {
      return apiGet<PreviewListResponse>(`/preview/list?mine=true&limit=${limit}`);
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

/**
 * Mutation hook to delete a preview
 *
 * Uses optimistic updates:
 * - Immediately removes preview from lists
 * - On error: restores the preview to lists
 * - On settled: invalidates to sync with server
 */
export function useMutationDeletePreview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      previewId,
    }: {
      previewId: string;
      sourcePageId?: string; // For targeted cache updates
    }) => {
      return apiDelete<{ success: boolean; message: string }>("/preview/delete", { previewId });
    },

    onMutate: async ({ previewId, sourcePageId }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["previews"] });

      // Snapshot previous values
      const previousPagePreviews = sourcePageId
        ? queryClient.getQueryData<PreviewListResponse>(["previews", "page", sourcePageId])
        : undefined;
      const previousMyPreviews = queryClient.getQueryData<PreviewListResponse>([
        "previews",
        "mine",
      ]);

      // Find the deleted preview for potential restore
      const deletedPreview =
        previousMyPreviews?.items.find((p) => p.id === previewId) ??
        previousPagePreviews?.items.find((p) => p.id === previewId);

      // Helper to remove preview from list
      const removePreview = (old: PreviewListResponse | undefined): PreviewListResponse => ({
        items: (old?.items ?? []).filter((preview) => preview.id !== previewId),
        nextCursor: old?.nextCursor,
      });

      // Optimistically remove from page list
      if (sourcePageId) {
        queryClient.setQueryData<PreviewListResponse>(
          ["previews", "page", sourcePageId],
          removePreview,
        );
      }

      // Optimistically remove from my previews list
      queryClient.setQueryData<PreviewListResponse>(["previews", "mine"], removePreview);

      return { previousPagePreviews, previousMyPreviews, deletedPreview, sourcePageId };
    },

    onError: (_error, variables, context) => {
      // Rollback to previous state
      if (context?.previousPagePreviews && variables.sourcePageId) {
        queryClient.setQueryData(
          ["previews", "page", variables.sourcePageId],
          context.previousPagePreviews,
        );
      }
      if (context?.previousMyPreviews) {
        queryClient.setQueryData(["previews", "mine"], context.previousMyPreviews);
      }
    },

    onSettled: () => {
      // Invalidate all preview queries to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["previews"],
      });
    },
  });
}

/**
 * Mutation hook to update a preview (expiresAt, isPublic)
 *
 * Uses optimistic updates:
 * - Immediately updates preview in lists
 * - On error: restores the previous values
 * - On settled: invalidates to sync with server
 */
export function useMutationUpdatePreview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      previewId,
      expiresAt,
      isPublic,
    }: {
      previewId: string;
      expiresAt?: string | null;
      isPublic?: boolean;
      sourcePageId?: string; // For targeted cache updates
    }) => {
      return apiPatch<PreviewCreateResponse>("/preview/update", {
        previewId,
        expiresAt,
        isPublic,
      });
    },

    onMutate: async ({ previewId, expiresAt, isPublic, sourcePageId }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["previews"] });

      // Snapshot previous values
      const previousPagePreviews = sourcePageId
        ? queryClient.getQueryData<PreviewListResponse>(["previews", "page", sourcePageId])
        : undefined;
      const previousMyPreviews = queryClient.getQueryData<PreviewListResponse>([
        "previews",
        "mine",
      ]);

      // Helper to update preview in list
      const updatePreview = (old: PreviewListResponse | undefined): PreviewListResponse => ({
        items: (old?.items ?? []).map((preview) =>
          preview.id === previewId
            ? {
                ...preview,
                expiresAt: expiresAt !== undefined ? expiresAt : preview.expiresAt,
                isPublic: isPublic !== undefined ? isPublic : preview.isPublic,
              }
            : preview,
        ),
        nextCursor: old?.nextCursor,
      });

      // Optimistically update in page list
      if (sourcePageId) {
        queryClient.setQueryData<PreviewListResponse>(
          ["previews", "page", sourcePageId],
          updatePreview,
        );
      }

      // Optimistically update in my previews list
      queryClient.setQueryData<PreviewListResponse>(["previews", "mine"], updatePreview);

      return { previousPagePreviews, previousMyPreviews, sourcePageId };
    },

    onError: (_error, variables, context) => {
      // Rollback to previous state
      if (context?.previousPagePreviews && variables.sourcePageId) {
        queryClient.setQueryData(
          ["previews", "page", variables.sourcePageId],
          context.previousPagePreviews,
        );
      }
      if (context?.previousMyPreviews) {
        queryClient.setQueryData(["previews", "mine"], context.previousMyPreviews);
      }
    },

    onSettled: () => {
      // Invalidate all preview queries to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["previews"],
      });
    },
  });
}

/**
 * Get the preview URL for a given preview ID
 */
export function getPreviewUrl(previewId: string): string {
  const previewBase =
    import.meta.env.VITE_PREVIEW_URL ||
    `${window.location.origin.replace("dashboard.", "preview.")}`;
  return `${previewBase}/${previewId}`;
}
