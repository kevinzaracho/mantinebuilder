import { useQuery } from "@tanstack/react-query";
import { ThemeEditResponse } from "@shared/types";
import { apiGet, buildQueryString } from "@lib/api/api-client";

export function useQueryThemeEditor({ themeId }: { themeId?: string }) {
  const queryThemeEditor = useQuery({
    enabled: Boolean(themeId),
    queryKey: ["theme-editor", themeId],
    queryFn: async ({ signal }) => {
      if (!themeId) {
        throw new Error("Theme ID is required");
      }

      return apiGet<ThemeEditResponse>(`/projects/themes/edit${buildQueryString({ themeId })}`, {
        signal,
      });
    },
  });

  return { queryThemeEditor };
}
