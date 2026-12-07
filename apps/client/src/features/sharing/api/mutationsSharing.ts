import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiPatch, apiPost } from "@lib/api/api-client";
import type { CreateInvitationsData, UpdateMemberRoleData } from "@shared/schemas/sharing";
import type { ProjectRole } from "@shared/roles";
import type {
  AcceptInvitationResponse,
  CreateInvitationsResponse,
  InvitableRole,
  ProjectMembersResponse,
  TransferOwnershipResponse,
} from "@shared/types/sharing";
import { apiDeleteNoContent } from "./sharing-request";
import { projectDetailsKey, projectListKey, sharingKeys } from "./sharing-keys";

/** Who an accept or decline call targets: the link token, or the invitation id from the start page. */
export type InvitationTarget = { kind: "token"; token: string } | { kind: "id"; id: string };

type MembersSnapshot = ProjectMembersResponse | undefined;

/** Applies an update to the cached members list and returns what it was before, for rollback. */
function patchMembers(
  queryClient: QueryClient,
  projectId: string,
  update: (data: ProjectMembersResponse) => ProjectMembersResponse,
): MembersSnapshot {
  const key = sharingKeys.members(projectId);
  const previous = queryClient.getQueryData<ProjectMembersResponse>(key);
  if (previous) {
    queryClient.setQueryData<ProjectMembersResponse>(key, update(previous));
  }
  return previous;
}

function restoreMembers(queryClient: QueryClient, projectId: string, snapshot: MembersSnapshot) {
  if (snapshot) {
    queryClient.setQueryData(sharingKeys.members(projectId), snapshot);
  }
}

/** After a membership change: members, project details (role) and the project cards. */
function refreshAfterMembershipChange(queryClient: QueryClient, projectId: string) {
  void queryClient.invalidateQueries({ queryKey: sharingKeys.members(projectId) });
  void queryClient.invalidateQueries({ queryKey: projectDetailsKey(projectId) });
  void queryClient.invalidateQueries({ queryKey: projectListKey });
}

/** Invites addresses as editors or viewers. The response lists who was invited and who was skipped. */
export function useMutationInviteMembers(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateInvitationsData) =>
      apiPost<CreateInvitationsResponse>(
        `/projects/${encodeURIComponent(projectId)}/invitations`,
        input,
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: sharingKeys.members(projectId) });
    },
  });
}

/** Revokes an open invitation. Removed from the list at once, and put back if the server refuses. */
export function useMutationRevokeInvitation(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invitationId: string) =>
      apiDeleteNoContent(
        `/projects/${encodeURIComponent(projectId)}/invitations/${encodeURIComponent(invitationId)}`,
      ),
    onMutate: async (invitationId) => {
      await queryClient.cancelQueries({ queryKey: sharingKeys.members(projectId) });
      const snapshot = patchMembers(queryClient, projectId, (data) => ({
        ...data,
        invitations: data.invitations.filter((invitation) => invitation.id !== invitationId),
      }));
      return { snapshot };
    },
    onError: (_error, _invitationId, context) => {
      restoreMembers(queryClient, projectId, context?.snapshot);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: sharingKeys.members(projectId) });
    },
  });
}

/** Sends a fresh link for an open invitation. The server rotates the token and the expiry. */
export function useMutationResendInvitation(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invitationId: string) =>
      apiPost<{ id: string; email: string; role: InvitableRole; expiresAt: string }>(
        `/projects/${encodeURIComponent(projectId)}/invitations/${encodeURIComponent(invitationId)}/resend`,
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: sharingKeys.members(projectId) });
    },
  });
}

/** Changes an existing member's role (owner only). Shown at once, rolled back on error. */
export function useMutationChangeMemberRole(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: InvitableRole }) =>
      apiPatch<{ userId: string; role: ProjectRole }>(
        `/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`,
        { role } satisfies UpdateMemberRoleData,
      ),
    onMutate: async ({ userId, role }) => {
      await queryClient.cancelQueries({ queryKey: sharingKeys.members(projectId) });
      const snapshot = patchMembers(queryClient, projectId, (data) => ({
        ...data,
        members: data.members.map((member) =>
          member.userId === userId ? { ...member, role } : member,
        ),
      }));
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      restoreMembers(queryClient, projectId, context?.snapshot);
    },
    onSettled: () => {
      refreshAfterMembershipChange(queryClient, projectId);
    },
  });
}

/**
 * Removes a member (owner), or leaves the project when the target is the caller. The server
 * answers 204, so the call goes through apiDeleteNoContent.
 */
export function useMutationRemoveMember(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) =>
      apiDeleteNoContent(
        `/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`,
      ),
    onMutate: async (userId) => {
      await queryClient.cancelQueries({ queryKey: sharingKeys.members(projectId) });
      const snapshot = patchMembers(queryClient, projectId, (data) => ({
        ...data,
        members: data.members.filter((member) => member.userId !== userId),
      }));
      return { snapshot };
    },
    onError: (_error, _userId, context) => {
      restoreMembers(queryClient, projectId, context?.snapshot);
    },
    onSettled: () => {
      refreshAfterMembershipChange(queryClient, projectId);
    },
  });
}

/** Hands ownership to another member. The server does both role changes in one batch. */
export function useMutationTransferOwnership(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) =>
      apiPost<TransferOwnershipResponse>(
        `/projects/${encodeURIComponent(projectId)}/transfer-ownership`,
        { userId },
      ),
    onSettled: () => {
      refreshAfterMembershipChange(queryClient, projectId);
    },
  });
}

/** Accepts an invitation, from the invite page (token) or the start page (id). */
export function useMutationAcceptInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (target: InvitationTarget) =>
      apiPost<AcceptInvitationResponse>(invitationPath(target, "accept")),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sharingKeys.myInvitations() });
      void queryClient.invalidateQueries({ queryKey: projectListKey });
    },
  });
}

/** Declines an invitation. The server keeps it as revoked. */
export function useMutationDeclineInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (target: InvitationTarget) =>
      apiPost<{ success: boolean }>(invitationPath(target, "decline")),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sharingKeys.myInvitations() });
    },
  });
}

function invitationPath(target: InvitationTarget, action: "accept" | "decline"): string {
  if (target.kind === "token") {
    return `/invitations/${encodeURIComponent(target.token)}/${action}`;
  }
  return `/invitations/by-id/${encodeURIComponent(target.id)}/${action}`;
}
