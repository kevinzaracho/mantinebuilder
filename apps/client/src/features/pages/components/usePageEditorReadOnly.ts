import { useSearchParams } from "react-router";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { canEdit } from "@shared/roles";

/**
 * Whether the page editor panels (inspector, layers, insert) are read-only for this user.
 *
 * Local projects are always editable. Server projects are read-only unless the caller's role
 * can edit (owner or editor). While the role is still loading, the panels stay read-only, so a
 * viewer never gets an edit window before the role arrives. The server enforces the same rule.
 */
export function usePageEditorReadOnly(): boolean {
  const [searchParams] = useSearchParams();
  const isLocalProject = searchParams.get("local") === "true";
  const { queryProjectDetails } = useQueryProjectDetails();

  if (isLocalProject) return false;
  return !canEdit(queryProjectDetails.data?.yourRole);
}
