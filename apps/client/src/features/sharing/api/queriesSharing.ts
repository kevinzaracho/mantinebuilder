import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@lib/api/api-client";
import type {
  InvitationPreview,
  MyInvitation,
  ProjectMembersResponse,
} from "@shared/types/sharing";
import { sharingKeys } from "./sharing-keys";

/** Members of a project and, for owners and editors, its open invitations. */
export function useQueryProjectMembers({
  projectId,
  enabled = true,
}: {
  projectId: string;
  enabled?: boolean;
}) {
  const queryMembers = useQuery({
    queryKey: sharingKeys.members(projectId),
    queryFn: ({ signal }) =>
      apiGet<ProjectMembersResponse>(`/projects/${encodeURIComponent(projectId)}/members`, {
        signal,
      }),
    enabled: enabled && projectId !== "",
  });

  return { queryMembers };
}

/** Pending invitations for the signed-in user's email (start page). */
export function useQueryMyInvitations({ enabled = true }: { enabled?: boolean } = {}) {
  const queryMyInvitations = useQuery({
    queryKey: sharingKeys.myInvitations(),
    queryFn: ({ signal }) => apiGet<MyInvitation[]>("/invitations", { signal }),
    enabled,
  });

  return { queryMyInvitations };
}

/**
 * The invite page's view of a link token. Anyone may read it, and it reveals only what the page
 * shows. A 404 is final, so it is not retried.
 */
export function useQueryInvitePreview(token: string) {
  const queryInvitePreview = useQuery({
    queryKey: sharingKeys.invitePreview(token),
    queryFn: ({ signal }) =>
      apiGet<InvitationPreview>(`/invitations/${encodeURIComponent(token)}`, { signal }),
    enabled: token !== "",
    retry: false,
  });

  return { queryInvitePreview };
}
