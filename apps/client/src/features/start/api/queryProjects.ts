import { useQuery } from "@tanstack/react-query";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { apiGet } from "@lib/api/api-client";
import type { ProjectListItem } from "@shared/types";

/**
 * Query hook to fetch all projects for the current user
 */
export function useQueryProjects() {
  const { isAuthenticated } = useGuestMode();

  const queryProjects = useQuery({
    queryKey: ["projects/list"],
    queryFn: () => apiGet<ProjectListItem[]>("/projects/list"),
    enabled: isAuthenticated,
  });

  return { queryProjects };
}
