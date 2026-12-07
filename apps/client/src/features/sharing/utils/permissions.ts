import { ProjectRole, canEdit, isOwner } from "@shared/roles";
import type { InvitableRole, ProjectMemberInfo } from "@shared/types/sharing";

/**
 * Who may do what in the share dialog. These mirror the server rules in
 * apps/server/src/routes/sharing: the server still decides, the UI only hides what would fail.
 */

/** Sessions carry only the email, so a member row is "you" when the emails match. */
export function isSameAccount(sessionEmail: string | undefined, memberEmail: string): boolean {
  return (
    sessionEmail !== undefined && sessionEmail.trim().toLowerCase() === memberEmail.toLowerCase()
  );
}

/** Owners invite editors and viewers. Editors invite viewers only. Viewers invite nobody. */
export function inviteRolesFor(callerRole: string | undefined): InvitableRole[] {
  if (isOwner(callerRole)) {
    return [ProjectRole.EDITOR, ProjectRole.VIEWER];
  }
  if (callerRole === ProjectRole.EDITOR) {
    return [ProjectRole.VIEWER];
  }
  return [];
}

/** Members and open invitations are visible to owners and editors. Viewers see members only. */
export function canSeePendingInvitations(callerRole: string | undefined): boolean {
  return canEdit(callerRole);
}

/** Only the owner changes roles, and never their own. */
export function canChangeMemberRole(
  callerRole: string | undefined,
  member: Pick<ProjectMemberInfo, "role">,
  isSelf: boolean,
): boolean {
  return isOwner(callerRole) && !isSelf && member.role !== ProjectRole.OWNER;
}

/** The owner removes other members. Anyone may leave, except the owner, who must transfer first. */
export function canRemoveMember(
  callerRole: string | undefined,
  member: Pick<ProjectMemberInfo, "role">,
  isSelf: boolean,
): boolean {
  if (isSelf) {
    return member.role !== ProjectRole.OWNER;
  }
  return isOwner(callerRole) && member.role !== ProjectRole.OWNER;
}

/** Ownership moves from the owner to another member. */
export function canTransferOwnership(
  callerRole: string | undefined,
  member: Pick<ProjectMemberInfo, "role">,
  isSelf: boolean,
): boolean {
  return isOwner(callerRole) && !isSelf && member.role !== ProjectRole.OWNER;
}
