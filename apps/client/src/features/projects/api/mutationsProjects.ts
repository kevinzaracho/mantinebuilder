import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost, apiPut, apiDelete } from "@lib/api/api-client";
import type {
  CreateProjectResponse,
  RenameProjectResponse,
  ProjectListItem,
  ProjectDetails,
} from "@shared/types";
import type { WithOptimisticFlag } from "@shared/types/optimistic";
import { generateTempId } from "@lib/mutations/createOptimisticMutation";

// Type alias for optimistic project items
type OptimisticProjectListItem = WithOptimisticFlag<ProjectListItem>;

/**
 * Mutation hook to create a new project
 *
 * Uses optimistic updates with temporary ID:
 * - Immediately adds project to list with temp ID
 * - On success: replaces temp ID with real server ID
 * - On error: removes the optimistic item
 */
export function useMutationCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name }: { name: string }) => {
      return apiPost<CreateProjectResponse>("/projects/new", { name });
    },

    onMutate: async ({ name }) => {
      // Cancel outgoing refetches to prevent race conditions
      await queryClient.cancelQueries({ queryKey: ["projects/list"] });

      // Snapshot previous value for rollback
      const previousProjects = queryClient.getQueryData<ProjectListItem[]>(["projects/list"]);

      // Generate temporary ID
      const tempId = generateTempId();

      // Create optimistic project
      const optimisticProject: OptimisticProjectListItem = {
        id: tempId,
        name,
        yourRole: "owner",
        role: "owner",
        memberCount: 1,
        members: [],
        updatedAt: new Date().toISOString(),
        currentTheme: null,
        _isOptimistic: true,
        _tempId: tempId,
      };

      // Add optimistic project to list (prepend)
      queryClient.setQueryData<OptimisticProjectListItem[]>(["projects/list"], (old = []) => [
        optimisticProject,
        ...old,
      ]);

      return { previousProjects, tempId };
    },

    onError: (_error, _variables, context) => {
      // Rollback to previous state
      if (context?.previousProjects) {
        queryClient.setQueryData(["projects/list"], context.previousProjects);
      }
    },

    onSuccess: (data, _variables, context) => {
      // Replace optimistic item with real data from server
      queryClient.setQueryData<ProjectListItem[]>(["projects/list"], (old = []) =>
        old.map((project) =>
          "_tempId" in project && project._tempId === context?.tempId
            ? {
                id: data.id,
                name: data.name,
                yourRole: "owner",
                role: "owner",
                memberCount: 1,
                members: [],
                updatedAt: new Date().toISOString(),
                currentTheme: null,
              }
            : project,
        ),
      );
    },

    onSettled: () => {
      // Always refetch to ensure consistency with server
      void queryClient.invalidateQueries({ queryKey: ["projects/list"] });
    },
  });
}

/**
 * Mutation hook to rename a project
 *
 * Uses optimistic updates:
 * - Immediately updates project name in list and details cache
 * - On error: rolls back to previous name
 * - On settled: invalidates to sync with server
 */
export function useMutationRenameProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ projectId, name }: { projectId: string; name: string }) => {
      return apiPut<RenameProjectResponse>("/projects/rename", {
        projectId,
        name,
      });
    },

    onMutate: async ({ projectId, name }) => {
      // Cancel outgoing refetches to prevent race conditions
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["projects/list"] }),
        queryClient.cancelQueries({ queryKey: ["project-details", projectId] }),
      ]);

      // Snapshot previous values for rollback
      const previousList = queryClient.getQueryData<ProjectListItem[]>(["projects/list"]);
      const previousDetails = queryClient.getQueryData<ProjectDetails>([
        "project-details",
        projectId,
      ]);

      // Optimistically update project list
      queryClient.setQueryData<ProjectListItem[]>(["projects/list"], (old = []) =>
        old.map((project) =>
          project.id === projectId
            ? { ...project, name, updatedAt: new Date().toISOString() }
            : project,
        ),
      );

      // Optimistically update project details
      if (previousDetails) {
        queryClient.setQueryData<ProjectDetails>(["project-details", projectId], {
          ...previousDetails,
          name,
        });
      }

      return { previousList, previousDetails, projectId };
    },

    onError: (_error, _variables, context) => {
      // Rollback to previous state
      if (context?.previousList) {
        queryClient.setQueryData(["projects/list"], context.previousList);
      }
      if (context?.previousDetails) {
        queryClient.setQueryData(["project-details", context.projectId], context.previousDetails);
      }
    },

    onSettled: (_data, _error, { projectId }) => {
      // Invalidate to sync with server
      void queryClient.invalidateQueries({ queryKey: ["projects/list"] });
      void queryClient.invalidateQueries({
        queryKey: ["project-details", projectId],
      });
    },
  });
}

/**
 * Mutation hook to delete a project
 *
 * NOT optimistic - deletion has cascade effects and is destructive.
 * Shows loading state while waiting for server confirmation.
 */
export function useMutationDeleteProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ projectId }: { projectId: string }) => {
      return apiDelete("/projects/delete", { projectId });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects/list"] });
    },
  });
}
