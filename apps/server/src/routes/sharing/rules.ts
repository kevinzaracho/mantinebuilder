import { DAY_MS } from "@shared/constants/durations";
import { ProjectRole, hasMinimumRole } from "@shared/roles";
import type { InvitationStatus, InvitableRole } from "@shared/types/sharing";

/**
 * Pure sharing rules, free of I/O so they can be unit tested. The handlers load rows and call
 * these functions to decide what happens.
 */

/** Invitation links stay valid for 14 days after they are sent or resent. */
export const INVITATION_EXPIRY_DAYS = 14;
export const INVITATION_EXPIRY_MS = INVITATION_EXPIRY_DAYS * DAY_MS;

/** The columns of a ProjectInvitation row that decide its status. */
export interface InvitationState {
  acceptedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
}

/** Status of an invitation at `now`. Accepted wins over revoked, which wins over expired. */
export function invitationStatus(state: InvitationState, now: Date): InvitationStatus {
  if (state.acceptedAt) {
    return "accepted";
  }
  if (state.revokedAt) {
    return "revoked";
  }
  if (state.expiresAt.getTime() <= now.getTime()) {
    return "expired";
  }
  return "pending";
}

/** Not accepted and not revoked. Expired invitations still count as open until they are resent or revoked. */
export function isOpenInvitation(
  state: Pick<InvitationState, "acceptedAt" | "revokedAt">,
): boolean {
  return state.acceptedAt === null && state.revokedAt === null;
}

/** The invitation fields that matter for who may manage it. */
export interface InvitationOwnership {
  role: string;
  invitedById: string | null;
}

/**
 * Owners manage every invitation. Editors manage only the viewer invitations they sent
 * themselves. Viewers manage none.
 */
export function canManageInvitation(
  callerRole: string,
  callerId: string,
  invitation: InvitationOwnership,
): boolean {
  if (callerRole === ProjectRole.OWNER) {
    return true;
  }
  return (
    callerRole === ProjectRole.EDITOR &&
    invitation.role === ProjectRole.VIEWER &&
    invitation.invitedById === callerId
  );
}

/**
 * Role a user holds after accepting an invitation. An active membership keeps its role when it
 * is already at least as high; a removed (soft-deleted) membership or no membership takes the
 * invited role. Accepting never lowers anyone.
 */
export function roleAfterAccept(
  activeRole: string | null,
  invitedRole: InvitableRole,
): ProjectRole {
  if (activeRole !== null && hasMinimumRole(activeRole, invitedRole)) {
    return activeRole as ProjectRole;
  }
  return invitedRole;
}
