import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router";
import { ProjectDetails } from "@shared/types";
import { apiGet, buildQueryString } from "@lib/api/api-client";

export function useQueryProjectDetails() {
  const { projectId } = useParams<{ projectId: string }>();
  // A guest project lives in this browser: the server has nothing to say about it
  const [searchParams] = useSearchParams();
  const isLocalProject = searchParams.get("local") === "true";

  const queryProjectDetails = useQuery({
    queryKey: ["project-details", projectId],
    queryFn: ({ signal }) =>
      apiGet<ProjectDetails>("/projects/details" + buildQueryString({ projectId }), { signal }),
    enabled: !!projectId && !isLocalProject,
    placeholderData: keepPreviousData,
  });

  return { queryProjectDetails };
}
