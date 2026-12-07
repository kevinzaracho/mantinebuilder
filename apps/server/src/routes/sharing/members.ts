import { and, eq, exists, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { Hono } from "hono";
import { ProjectRole } from "@shared/roles";
import { TransferOwnershipSchema, UpdateMemberRoleSchema } from "@shared/schemas/sharing";
import type {
  InvitableRole,
  PendingInvitationInfo,
  ProjectMemberInfo,
  ProjectMembersResponse,
  TransferOwnershipResponse,
} from "@shared/types/sharing";
import { getDb } from "../../db/client";
import { projectUserMember } from "../../db/schema";
import type { AppEnv } from "../../env";
import { avatarPublicUrl } from "../../lib/avatars";
import { authenticate, parseJsonBody } from "../projects/guards";
import { logger } from "../../lib/logger";
import {
  findActiveMembership,
  invalidRequest,
  jsonError,
  notifyMembersChanged,
  requireProjectAccess,
} from "./common";
import {
  type InvitationRow,
  type MemberRow,
  loadMemberRows,
  loadOpenInvitationRows,
  roleRank,
} from "./queries";
import { canManageInvitation, invitationStatus } from "./rules";

/**
 * Member routes: list members (and open invitations), change a role, remove or leave, and
 * transfer ownership.
 */
export function registerMemberRoutes(app: Hono<AppEnv>): void {
  app.get("/api/projects/:projectId/members", async (c) => {
    const projectId = c.req.param("projectId");
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireProjectAccess(c, auth.userId, projectId, ProjectRole.VIEWER);
    if (!access.ok) return access.response;

    const db = getDb(c.env);
    const memberRows = await loadMemberRows(db, projectId);
    const now = new Date();
    const members = [...memberRows]
      .sort((a, b) => roleRank(a.role) - roleRank(b.role))
      .map((row) => toMemberInfo(c.env, row));

    const canSeeInvitations =
      access.role === ProjectRole.OWNER || access.role === ProjectRole.EDITOR;
    const invitations = canSeeInvitations
      ? (await loadOpenInvitationRows(db, projectId)).map((row) =>
          toPendingInvitation(row, access.role, auth.userId, now),
        )
      : [];

    const body: ProjectMembersResponse = { members, invitations };
    return c.json(body, 200);
  });

  app.patch("/api/projects/:projectId/members/:userId", async (c) => {
    const projectId = c.req.param("projectId");
    const targetId = c.req.param("userId");
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireProjectAccess(c, auth.userId, projectId, ProjectRole.OWNER);
    if (!access.ok) return access.response;

    if (targetId === auth.userId) {
      return jsonError(c, 400, "Owners cannot change their own role. Transfer ownership instead.");
    }

    const parsed = await parseJsonBody(c, UpdateMemberRoleSchema);
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }

    const db = getDb(c.env);
    const membership = await findActiveMembership(db, projectId, targetId);
    if (!membership) {
      return jsonError(c, 404, "Member not found");
    }

    try {
      await db
        .update(projectUserMember)
        .set({ role: parsed.data.role, updatedAt: new Date() })
        .where(
          and(
            eq(projectUserMember.projectId, projectId),
            eq(projectUserMember.userId, targetId),
            isNull(projectUserMember.deletedAt),
          ),
        );
    } catch (error) {
      logger.error("[sharing/members] Error updating role:", error);
      return jsonError(c, 500, "Unable to change role");
    }

    notifyMembersChanged(c, projectId);
    return c.json({ userId: targetId, role: parsed.data.role }, 200);
  });

  app.delete("/api/projects/:projectId/members/:userId", async (c) => {
    const projectId = c.req.param("projectId");
    const targetId = c.req.param("userId");
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireProjectAccess(c, auth.userId, projectId, ProjectRole.VIEWER);
    if (!access.ok) return access.response;

    if (targetId === auth.userId) {
      // Anyone may leave, except the owner, who must hand the project over first.
      if (access.role === ProjectRole.OWNER) {
        return jsonError(c, 400, "Transfer ownership before leaving this project");
      }
    } else if (access.role !== ProjectRole.OWNER) {
      return jsonError(c, 403, "Requires owner role");
    }

    const db = getDb(c.env);
    const membership = await findActiveMembership(db, projectId, targetId);
    if (!membership) {
      return jsonError(c, 404, "Member not found");
    }

    try {
      await db
        .update(projectUserMember)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(projectUserMember.projectId, projectId),
            eq(projectUserMember.userId, targetId),
            isNull(projectUserMember.deletedAt),
          ),
        );
    } catch (error) {
      logger.error("[sharing/members] Error removing member:", error);
      return jsonError(c, 500, "Unable to remove member");
    }

    notifyMembersChanged(c, projectId);
    return c.body(null, 204);
  });

  app.post("/api/projects/:projectId/transfer-ownership", async (c) => {
    const projectId = c.req.param("projectId");
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireProjectAccess(c, auth.userId, projectId, ProjectRole.OWNER);
    if (!access.ok) return access.response;

    const parsed = await parseJsonBody(c, TransferOwnershipSchema);
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const newOwnerId = parsed.data.userId;
    if (newOwnerId === auth.userId) {
      return jsonError(c, 400, "You already own this project");
    }

    const db = getDb(c.env);
    const membership = await findActiveMembership(db, projectId, newOwnerId);
    if (!membership) {
      return jsonError(c, 404, "Member not found");
    }

    // One atomic batch. The first statement promotes the target. The second demotes the
    // caller, and only while the target is an owner, so the project never has zero owners.
    const now = new Date();
    const targetOwner = alias(projectUserMember, "transfer_target");
    const promote = db
      .update(projectUserMember)
      .set({ role: ProjectRole.OWNER, updatedAt: now })
      .where(
        and(
          eq(projectUserMember.projectId, projectId),
          eq(projectUserMember.userId, newOwnerId),
          isNull(projectUserMember.deletedAt),
        ),
      )
      .returning({ id: projectUserMember.id });
    const demote = db
      .update(projectUserMember)
      .set({ role: ProjectRole.EDITOR, updatedAt: now })
      .where(
        and(
          eq(projectUserMember.projectId, projectId),
          eq(projectUserMember.userId, auth.userId),
          isNull(projectUserMember.deletedAt),
          exists(
            db
              .select({ id: targetOwner.id })
              .from(targetOwner)
              .where(
                and(
                  eq(targetOwner.projectId, projectId),
                  eq(targetOwner.userId, newOwnerId),
                  eq(targetOwner.role, ProjectRole.OWNER),
                  isNull(targetOwner.deletedAt),
                ),
              ),
          ),
        ),
      )
      .returning({ id: projectUserMember.id });

    try {
      const [promoted] = await db.batch([promote, demote]);
      if (promoted.length === 0) {
        // The target left between the check and the batch. Nothing changed.
        return jsonError(c, 404, "Member not found");
      }
    } catch (error) {
      logger.error("[sharing/members] Error transferring ownership:", error);
      return jsonError(c, 500, "Unable to transfer ownership");
    }

    notifyMembersChanged(c, projectId);
    const body: TransferOwnershipResponse = { projectId, ownerId: newOwnerId };
    return c.json(body, 200);
  });
}

function toMemberInfo(env: AppEnv["Bindings"], row: MemberRow): ProjectMemberInfo {
  return {
    userId: row.userId,
    username: row.username,
    email: row.email,
    avatarUrl: avatarPublicUrl(env, row.avatarFilename),
    role: row.role as ProjectRole,
    joinedAt: row.joinedAt.toISOString(),
  };
}

function toPendingInvitation(
  row: InvitationRow,
  callerRole: ProjectRole,
  callerId: string,
  now: Date,
): PendingInvitationInfo {
  const status = invitationStatus(row, now) === "expired" ? "expired" : "pending";
  return {
    id: row.id,
    email: row.email,
    role: row.role as InvitableRole,
    status,
    invitedBy: row.invitedByName,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    canManage: canManageInvitation(callerRole, callerId, row),
  };
}
