import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { notifications } from "@mantine/notifications";
import { apiGet, apiPost, buildQueryString } from "@lib/api/api-client";
import { getErrorMessage } from "@lib/api/api-errors";
import type {
  CurrentThemeResponse,
  SetCurrentThemeRequest,
  ProjectListItem,
  ThemeSummary,
} from "@shared/types";

export function useQueryCurrentTheme({ projectId }: { projectId: string }) {
  const queryCurrentTheme = useQuery({
    enabled: projectId.length > 0,
    queryKey: ["projects/themes/current", projectId],
    queryFn: async ({ signal }) => {
      return apiGet<CurrentThemeResponse | null>(
        `/projects/themes/current${buildQueryString({ projectId })}`,
        { signal },
      );
    },
  });

  return { queryCurrentTheme };
}

const NOTIFICATION_ID = "set-active-theme";

/**
 * Mutation hook to set the current theme for a project
 *
 * Uses optimistic updates:
 * - Immediately updates current theme in cache
 * - Shows notification during the process
 * - On error: rolls back to previous theme
 * - On settled: invalidates to sync with server
 */
export function useMutationSetCurrentTheme() {
  const queryClient = useQueryClient();

  const mutationSetCurrentTheme = useMutation({
    mutationFn: async ({ projectId, themeId }: SetCurrentThemeRequest) => {
      return apiPost<{ success: boolean }>("/projects/themes/current", {
        projectId,
        themeId,
      });
    },

    onMutate: async ({ projectId, themeId }) => {
      // Show loading notification
      notifications.show({
        id: NOTIFICATION_ID,
        title: "Updating...",
        message: "Setting active theme",
        loading: true,
        autoClose: false,
        withCloseButton: false,
      });

      // Cancel outgoing refetches
      await Promise.all([
        queryClient.cancelQueries({
          queryKey: ["projects/themes/current", projectId],
        }),
        queryClient.cancelQueries({ queryKey: ["project-details", projectId] }),
        queryClient.cancelQueries({ queryKey: ["projects/list"] }),
      ]);

      // Snapshot previous values
      const previousCurrentTheme = queryClient.getQueryData<CurrentThemeResponse | null>([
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

    onError: (error, _variables, context) => {
      // Show error notification
      notifications.update({
        id: NOTIFICATION_ID,
        title: "Error",
        message: getErrorMessage(error),
        color: "red",
        loading: false,
        autoClose: 4000,
        withCloseButton: true,
      });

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

    onSuccess: (_data, _variables) => {
      // Show success notification
      notifications.update({
        id: NOTIFICATION_ID,
        title: "Done",
        message: "Active theme updated",
        color: "green",
        loading: false,
        autoClose: 3000,
        withCloseButton: true,
      });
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

  return { mutationSetCurrentTheme };
}
