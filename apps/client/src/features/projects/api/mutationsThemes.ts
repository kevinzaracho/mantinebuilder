import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost, apiPut, apiDelete } from "@lib/api/api-client";
import type {
  ThemeSummary,
  CreateThemeResponse,
  CurrentThemeResponse,
  ProjectListItem,
  ProjectDetails,
} from "@shared/types";
import type { WithOptimisticFlag } from "@shared/types/optimistic";
import { generateTempId } from "@lib/mutations/createOptimisticMutation";

// Type alias for optimistic theme items
type OptimisticThemeSummary = WithOptimisticFlag<ThemeSummary>;

/**
 * Mutation hook to create a new theme
 *
 * Uses optimistic updates with temporary ID:
 * - Immediately adds theme to list with temp ID
 * - On success: replaces temp ID with real server ID
 * - On error: removes the optimistic item
 */
export function useMutationCreateTheme() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      projectId,
      name,
      setAsCurrentTheme = false,
      json,
    }: {
      projectId: string;
      name: string;
      setAsCurrentTheme?: boolean;
      json?: Record<string, unknown>;
    }) => {
      return apiPost<CreateThemeResponse>("/projects/themes/new", {
        projectId,
        name,
        setAsCurrentTheme,
        json,
      });
    },

    onMutate: async ({ projectId, name, setAsCurrentTheme }) => {
      // Cancel outgoing refetches
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["themes", projectId] }),
        queryClient.cancelQueries({
          queryKey: ["projects/themes/current", projectId],
        }),
      ]);

      // Snapshot previous values
      const previousThemes = queryClient.getQueryData<ThemeSummary[]>(["themes", projectId]);
      const previousCurrentTheme = queryClient.getQueryData<CurrentThemeResponse>([
        "projects/themes/current",
        projectId,
      ]);

      // Generate temporary ID
      const tempId = generateTempId();

      // Create optimistic theme
      const optimisticTheme: OptimisticThemeSummary = {
        id: tempId,
        name,
        updatedAt: new Date().toISOString(),
        _isOptimistic: true,
        _tempId: tempId,
      };

      // Add optimistic theme to list
      queryClient.setQueryData<OptimisticThemeSummary[]>(["themes", projectId], (old = []) => [
        ...old,
        optimisticTheme,
      ]);

      return {
        previousThemes,
        previousCurrentTheme,
        tempId,
        projectId,
        setAsCurrentTheme,
      };
    },

    onError: (_error, variables, context) => {
      // Rollback to previous state
      if (context?.previousThemes) {
        queryClient.setQueryData(["themes", variables.projectId], context.previousThemes);
      }
      if (context?.previousCurrentTheme) {
        queryClient.setQueryData(
          ["projects/themes/current", variables.projectId],
          context.previousCurrentTheme,
        );
      }
    },

    onSuccess: (data, variables, context) => {
      // Replace optimistic item with real data
      queryClient.setQueryData<ThemeSummary[]>(["themes", variables.projectId], (old = []) =>
        old.map((theme) =>
          "_tempId" in theme && theme._tempId === context?.tempId
            ? {
                id: data.id,
                name: data.name,
                updatedAt: new Date().toISOString(),
              }
            : theme,
        ),
      );

      // If set as current theme, update project-details cache immediately
      if (variables.setAsCurrentTheme) {
        queryClient.setQueryData<ProjectDetails>(["project-details", variables.projectId], (old) =>
          old
            ? {
                ...old,
                currentTheme: { id: data.id, name: data.name },
              }
            : old,
        );
        queryClient.setQueryData<CurrentThemeResponse>(
          ["projects/themes/current", variables.projectId],
          (old) => ({
            themeId: data.id,
            name: data.name,
            json: old?.json ?? {},
          }),
        );
      }
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["themes", variables.projectId],
      });
      if (variables.setAsCurrentTheme) {
        void queryClient.invalidateQueries({
          queryKey: ["projects/themes/current", variables.projectId],
        });
        void queryClient.invalidateQueries({ queryKey: ["projects/list"] });
        // Also invalidate project-details to update currentTheme in sidebar
        void queryClient.invalidateQueries({
          queryKey: ["project-details", variables.projectId],
        });
      }
    },
  });
}

/**
 * Mutation hook to rename a theme
 *
 * Uses optimistic updates:
 * - Immediately updates theme name in list cache
 * - On error: rolls back to previous name
 * - On settled: invalidates to sync with server
 */
export function useMutationRenameTheme() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      themeId,
      name,
    }: {
      themeId: string;
      name: string;
      projectId: string; // Required for cache updates
    }) => {
      return apiPut<{ id: string; name: string; updatedAt: string }>("/projects/themes/edit", {
        themeId,
        name,
      });
    },

    onMutate: async ({ themeId, name, projectId }) => {
      // Cancel outgoing refetches
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["themes", projectId] }),
        queryClient.cancelQueries({
          queryKey: ["projects/themes/current", projectId],
        }),
      ]);

      // Snapshot previous values
      const previousThemes = queryClient.getQueryData<ThemeSummary[]>(["themes", projectId]);
      const previousCurrentTheme = queryClient.getQueryData<CurrentThemeResponse>([
        "projects/themes/current",
        projectId,
      ]);

      // Optimistically update theme in list
      queryClient.setQueryData<ThemeSummary[]>(["themes", projectId], (old = []) =>
        old.map((theme) =>
          theme.id === themeId ? { ...theme, name, updatedAt: new Date().toISOString() } : theme,
        ),
      );

      // Optimistically update current theme if this is the current theme
      if (previousCurrentTheme && previousCurrentTheme.themeId === themeId) {
        queryClient.setQueryData<CurrentThemeResponse>(["projects/themes/current", projectId], {
          ...previousCurrentTheme,
          name,
        });
      }

      return { previousThemes, previousCurrentTheme, projectId, themeId };
    },

    onError: (_error, _variables, context) => {
      // Rollback to previous state
      if (context?.previousThemes) {
        queryClient.setQueryData(["themes", context.projectId], context.previousThemes);
      }
      if (context?.previousCurrentTheme) {
        queryClient.setQueryData(
          ["projects/themes/current", context.projectId],
          context.previousCurrentTheme,
        );
      }
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["themes", variables.projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["projects/themes/current", variables.projectId],
      });
    },
  });
}

/**
 * Mutation hook to delete a theme
 *
 * NOT fully optimistic - deletion can affect currentTheme.
 * Removes from list optimistically but waits for server to confirm.
 */
export function useMutationDeleteTheme() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      themeId,
    }: {
      themeId: string;
      projectId: string; // Required for cache updates
    }) => {
      return apiDelete("/projects/themes/edit", { themeId });
    },

    onMutate: async ({ themeId, projectId }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["themes", projectId] });

      // Snapshot previous value
      const previousThemes = queryClient.getQueryData<ThemeSummary[]>(["themes", projectId]);

      // Find the theme being deleted (for potential restore)
      const deletedTheme = previousThemes?.find((t) => t.id === themeId);

      // Optimistically remove theme from list
      queryClient.setQueryData<ThemeSummary[]>(["themes", projectId], (old = []) =>
        old.filter((theme) => theme.id !== themeId),
      );

      return { previousThemes, deletedTheme, projectId };
    },

    onError: (_error, _variables, context) => {
      // Rollback to previous state
      if (context?.previousThemes) {
        queryClient.setQueryData(["themes", context.projectId], context.previousThemes);
      }
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server (especially for currentTheme changes)
      void queryClient.invalidateQueries({
        queryKey: ["themes", variables.projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["projects/themes/current", variables.projectId],
      });
      void queryClient.invalidateQueries({ queryKey: ["projects/list"] });
    },
  });
}

/**
 * Mutation hook to set the current theme for a project
 *
 * Uses optimistic updates:
 * - Immediately updates current theme in cache
 * - On error: rolls back to previous theme
 * - On settled: invalidates to sync with server
 */
export function useMutationSetCurrentTheme() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ projectId, themeId }: { projectId: string; themeId: string | null }) => {
      return apiPost<{ success: boolean }>("/projects/themes/current", {
        projectId,
        themeId,
      });
    },

    onMutate: async ({ projectId, themeId }) => {
      // Cancel outgoing refetches
      await Promise.all([
        queryClient.cancelQueries({
          queryKey: ["projects/themes/current", projectId],
        }),
        queryClient.cancelQueries({ queryKey: ["project-details", projectId] }),
        queryClient.cancelQueries({ queryKey: ["projects/list"] }),
      ]);

      // Snapshot previous values
      const previousCurrentTheme = queryClient.getQueryData<CurrentThemeResponse>([
        "projects/themes/current",
        projectId,
      ]);
      const previousProjectList = queryClient.getQueryData<ProjectListItem[]>(["projects/list"]);
      const previousThemes = queryClient.getQueryData<ThemeSummary[]>(["themes", projectId]);

      // Find the new theme's name
      const newTheme = previousThemes?.find((t) => t.id === themeId);

      // Optimistically update current theme query
      if (themeId && newTheme) {
        queryClient.setQueryData<CurrentThemeResponse>(["projects/themes/current", projectId], {
          themeId,
          name: newTheme.name,
          json: previousCurrentTheme?.json ?? {},
        });
      } else if (!themeId) {
        // Setting to null (no theme)
        queryClient.setQueryData(["projects/themes/current", projectId], null);
      }

      // Optimistically update projects list
      queryClient.setQueryData<ProjectListItem[]>(["projects/list"], (old = []) =>
        old.map((project) =>
          project.id === projectId
            ? {
                ...project,
                currentTheme: themeId && newTheme ? { id: themeId, name: newTheme.name } : null,
              }
            : project,
        ),
      );

      return { previousCurrentTheme, previousProjectList, projectId };
    },

    onError: (_error, _variables, context) => {
      // Rollback to previous state
      if (context?.previousCurrentTheme !== undefined) {
        queryClient.setQueryData(
          ["projects/themes/current", context.projectId],
          context.previousCurrentTheme,
        );
      }
      if (context?.previousProjectList) {
        queryClient.setQueryData(["projects/list"], context.previousProjectList);
      }
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["projects/themes/current", variables.projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["project-details", variables.projectId],
      });
      void queryClient.invalidateQueries({ queryKey: ["projects/list"] });
    },
  });
}

/**
 * Mutation hook to update theme JSON content
 *
 * Used by the theme editor when saving changes.
 * Uses optimistic updates:
 * - Immediately updates theme JSON in cache
 * - On error: rolls back to previous JSON
 * - On settled: invalidates to sync with server
 */
export function useMutationUpdateThemeJson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      themeId,
      json,
    }: {
      themeId: string;
      projectId: string; // Required for cache updates
      json: Record<string, unknown>;
    }) => {
      return apiPut<{ id: string; name: string; updatedAt: string }>("/projects/themes/edit", {
        themeId,
        json,
      });
    },

    onMutate: async ({ themeId, projectId, json }) => {
      // Cancel outgoing refetches
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["theme-editor", themeId] }),
        queryClient.cancelQueries({
          queryKey: ["projects/themes/current", projectId],
        }),
        queryClient.cancelQueries({ queryKey: ["themes", projectId] }),
      ]);

      // Snapshot previous values
      const previousThemeEditor = queryClient.getQueryData<{
        id: string;
        name: string;
        json: Record<string, unknown>;
      }>(["theme-editor", themeId]);

      const previousCurrentTheme = queryClient.getQueryData<CurrentThemeResponse>([
        "projects/themes/current",
        projectId,
      ]);

      const previousThemes = queryClient.getQueryData<ThemeSummary[]>(["themes", projectId]);

      // Optimistically update theme-editor cache
      if (previousThemeEditor) {
        queryClient.setQueryData(["theme-editor", themeId], {
          ...previousThemeEditor,
          json,
        });
      }

      // Optimistically update current theme if this is the current theme
      if (previousCurrentTheme && previousCurrentTheme.themeId === themeId) {
        queryClient.setQueryData<CurrentThemeResponse>(["projects/themes/current", projectId], {
          ...previousCurrentTheme,
          json,
        });
      }

      // Optimistically update themes list updatedAt
      queryClient.setQueryData<ThemeSummary[]>(["themes", projectId], (old = []) =>
        old.map((theme) =>
          theme.id === themeId ? { ...theme, updatedAt: new Date().toISOString() } : theme,
        ),
      );

      return {
        previousThemeEditor,
        previousCurrentTheme,
        previousThemes,
        projectId,
        themeId,
      };
    },

    onError: (_error, _variables, context) => {
      // Rollback to previous state
      if (context?.previousThemeEditor) {
        queryClient.setQueryData(["theme-editor", context.themeId], context.previousThemeEditor);
      }
      if (context?.previousCurrentTheme) {
        queryClient.setQueryData(
          ["projects/themes/current", context.projectId],
          context.previousCurrentTheme,
        );
      }
      if (context?.previousThemes) {
        queryClient.setQueryData(["themes", context.projectId], context.previousThemes);
      }
    },

    onSettled: (_, __, variables) => {
      // Invalidate to sync with server
      void queryClient.invalidateQueries({
        queryKey: ["theme-editor", variables.themeId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["themes", variables.projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["projects/themes/current", variables.projectId],
      });
    },
  });
}
