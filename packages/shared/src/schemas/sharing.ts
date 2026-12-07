import { z } from "zod";
import { ProjectRole } from "../roles";

/**
 * Roles an invitation can grant. Ownership never comes from an invitation: it moves only
 * through the transfer-ownership endpoint, so a project keeps exactly one owner.
 */
export const InvitableRoleSchema = z.enum([ProjectRole.EDITOR, ProjectRole.VIEWER]);

export type InvitableRoleData = z.infer<typeof InvitableRoleSchema>;

/** Most addresses one invitation request may carry. */
export const MAX_INVITATION_EMAILS = 20;

/** Invitation address: trimmed and lowercased before it is validated and stored. */
export const InvitationEmailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

/**
 * POST /api/projects/:projectId/invitations. Owners may invite editors and viewers; editors may
 * invite viewers only (enforced by the handler, which knows the caller's role).
 */
export const CreateInvitationsSchema = z.object({
  emails: z.array(InvitationEmailSchema).min(1).max(MAX_INVITATION_EMAILS),
  role: InvitableRoleSchema,
});

export type CreateInvitationsData = z.infer<typeof CreateInvitationsSchema>;

/** PATCH /api/projects/:projectId/members/:userId. Ownership is never set this way. */
export const UpdateMemberRoleSchema = z.object({
  role: InvitableRoleSchema,
});

export type UpdateMemberRoleData = z.infer<typeof UpdateMemberRoleSchema>;

/** POST /api/projects/:projectId/transfer-ownership. */
export const TransferOwnershipSchema = z.object({
  userId: z.cuid(),
});

export type TransferOwnershipData = z.infer<typeof TransferOwnershipSchema>;
