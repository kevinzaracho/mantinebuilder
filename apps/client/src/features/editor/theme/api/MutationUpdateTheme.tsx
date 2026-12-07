import { useParams } from "react-router";
import { useMutationUpdateThemeJson } from "@features/projects/api/mutationsThemes";

/**
 * MutationUpdateTheme - Hook for updating theme JSON in editor
 *
 * This is a wrapper around the centralized useMutationUpdateThemeJson hook
 * that automatically includes themeId and projectId from route params.
 */
export function MutationUpdateTheme() {
  const { themeId, projectId } = useParams<{
    themeId: string;
    projectId: string;
  }>();

  const mutation = useMutationUpdateThemeJson();

  // Create a wrapped mutation that includes projectId and themeId
  const mutationUpdateTheme = {
    ...mutation,
    mutateAsync: async ({ json }: { json: unknown }) => {
      if (!themeId) {
        throw new Error("Theme ID is required");
      }
      if (!projectId) {
        throw new Error("Project ID is required");
      }
      return mutation.mutateAsync({
        themeId,
        projectId,
        json: json as Record<string, unknown>,
      });
    },
    mutate: ({ json }: { json: unknown }) => {
      if (!themeId || !projectId) {
        console.error("Theme ID and Project ID are required");
        return;
      }
      mutation.mutate({
        themeId,
        projectId,
        json: json as Record<string, unknown>,
      });
    },
  };

  return { mutationUpdateTheme };
}
