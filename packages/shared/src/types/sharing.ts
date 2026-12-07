import type { ProjectRole } from "../roles";

/** Role an invitation grants. */
export type InvitableRole = "editor" | "viewer";

/** Lifecycle of an invitation as the invite page sees it. */
export type InvitationStatus = "pending" | "expired" | "accepted" | "revoked";

/** Why an address in an invitation request was not invited. */
export type SkippedInvitationReason = "already_member" | "already_invited" | "email_failed";

/** One member of a project, as the members endpoint returns it. */
export interface ProjectMemberInfo {
  userId: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  role: ProjectRole;
  joinedAt: string;
}

/** A pending or expired invitation shown to owners and editors. */
export interface PendingInvitationInfo {
  id: string;
  email: string;
  role: InvitableRole;
  /** "expired" invitations stay listed so they can be resent. */
  status: "pending" | "expired";
  /** Username of the member who sent it, or null when that account is gone. */
  invitedBy: string | null;
  createdAt: string;
  expiresAt: string;
  /** Whether the caller may revoke or resend this invitation. */
  canManage: boolean;
}

/** GET /api/projects/:projectId/members. `invitations` is empty for viewers. */
export interface ProjectMembersResponse {
  members: ProjectMemberInfo[];
  invitations: PendingInvitationInfo[];
}

/** An address that received an invitation (or was refreshed and resent). */
export interface InvitedEntry {
  id: string;
  email: string;
  role: InvitableRole;
  expiresAt: string;
}

/** An address that was not invited, with the reason. */
export interface SkippedEntry {
  email: string;
  reason: SkippedInvitationReason;
}

/** POST /api/projects/:projectId/invitations response. */
export interface CreateInvitationsResponse {
  invited: InvitedEntry[];
  skipped: SkippedEntry[];
}

/** Who sent an invitation. Both fields are null when that account no longer exists. */
export interface InviterInfo {
  name: string | null;
  avatarUrl: string | null;
}

/** GET /api/invitations/:token. Carries no data beyond what the invite page shows. */
export interface InvitationPreview {
  status: InvitationStatus;
  projectName: string;
  inviter: InviterInfo;
  role: InvitableRole;
  email: string;
}

/** One pending invitation for the signed-in user, for the start page. */
export interface MyInvitation {
  id: string;
  projectId: string;
  projectName: string;
  role: InvitableRole;
  inviter: InviterInfo;
  createdAt: string;
  expiresAt: string;
}

/** POST /api/invitations/:token/accept response. */
export interface AcceptInvitationResponse {
  projectId: string;
  role: ProjectRole;
}

/** Avatar stack entry on project cards. */
export interface ProjectMemberSummary {
  userId: string;
  username: string;
  avatarUrl: string | null;
}

/**
 * Fields added to each item of GET /api/projects/list. `members` holds the first five members
 * (owner first), `memberCount` counts all active members.
 */
export interface ProjectListSharingFields {
  role: ProjectRole;
  memberCount: number;
  members: ProjectMemberSummary[];
}

/** POST /api/projects/:projectId/transfer-ownership response. */
export interface TransferOwnershipResponse {
  projectId: string;
  ownerId: string;
}
