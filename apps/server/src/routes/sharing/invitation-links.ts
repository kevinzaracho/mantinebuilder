import { and, desc, eq, gt, isNull, type SQL, notExists } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { Hono } from "hono";
import type { ProjectRole } from "@shared/roles";
import type {
  AcceptInvitationResponse,
  InvitableRole,
  InvitationPreview,
  InviterInfo,
  MyInvitation,
} from "@shared/types/sharing";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { project, projectInvitation, projectUserMember, user } from "../../db/schema";
import type { AppContext, AppEnv, Env } from "../../env";
import { avatarPublicUrl } from "../../lib/avatars";
import { logger } from "../../lib/logger";
import { authenticate } from "../projects/guards";
import {
  findMembershipRow,
  hashInvitationToken,
  jsonError,
  normalizeEmail,
  notifyMembersChanged,
} from "./common";
import { type InvitationDetail, findAccount, findInvitationDetail } from "./queries";
import { invitationStatus, roleAfterAccept } from "./rules";

const WRONG_EMAIL = "This invitation was sent to a different email address";
const NOT_FOUND = "Invitation not found";

/**
 * Invite links and the start page. The token routes serve the invite page (anyone may preview;
 * accepting and declining need a signed-in account whose email matches). The by-id routes let
 * the start page act on the same invitations without holding their tokens, which are never
 * stored.
 */
export function registerInvitationLinkRoutes(app: Hono<AppEnv>): void {
  app.get("/api/invitations", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const db = getDb(c.env);
    const account = await findAccount(db, auth.userId);
    if (!account) {
      return jsonError(c, 404, "User not found");
    }

    const inviter = alias(user, "invitation_inviter");
    const member = alias(projectUserMember, "invitation_member");
    const rows = await db
      .select({
        id: projectInvitation.id,
        projectId: projectInvitation.projectId,
        projectName: project.name,
        role: projectInvitation.role,
        createdAt: projectInvitation.createdAt,
        expiresAt: projectInvitation.expiresAt,
        inviterName: inviter.username,
        inviterAvatarFilename: inviter.avatarFilename,
      })
      .from(projectInvitation)
      .innerJoin(
        project,
        and(eq(project.id, projectInvitation.projectId), isNull(project.deletedAt)),
      )
      .leftJoin(inviter, eq(inviter.id, projectInvitation.invitedById))
      .where(
        and(
          eq(projectInvitation.email, normalizeEmail(account.email)),
          isNull(projectInvitation.acceptedAt),
          isNull(projectInvitation.revokedAt),
          gt(projectInvitation.expiresAt, new Date()),
          notExists(
            db
              .select({ id: member.id })
              .from(member)
              .where(
                and(
                  eq(member.projectId, projectInvitation.projectId),
                  eq(member.userId, auth.userId),
                  isNull(member.deletedAt),
                ),
              ),
          ),
        ),
      )
      .orderBy(desc(projectInvitation.createdAt));

    const body: MyInvitation[] = rows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      projectName: row.projectName,
      role: row.role as InvitableRole,
      inviter: {
        name: row.inviterName ?? null,
        avatarUrl: avatarPublicUrl(c.env, row.inviterAvatarFilename),
      },
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
    }));
    return c.json(body, 200);
  });

  app.get("/api/invitations/:token", async (c) => {
    const invitation = await findByToken(c, c.req.param("token"));
    if (!invitation) {
      return jsonError(c, 404, NOT_FOUND);
    }

    const body: InvitationPreview = {
      status: invitationStatus(invitation, new Date()),
      projectName: invitation.projectName,
      inviter: toInviter(c.env, invitation),
      role: invitation.role as InvitableRole,
      email: invitation.email,
    };
    return c.json(body, 200);
  });

  app.post("/api/invitations/:token/accept", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const invitation = await findByToken(c, c.req.param("token"));
    if (!invitation) {
      return jsonError(c, 404, NOT_FOUND);
    }
    return acceptInvitation(c, auth.userId, invitation);
  });

  app.post("/api/invitations/:token/decline", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const invitation = await findByToken(c, c.req.param("token"));
    if (!invitation) {
      return jsonError(c, 404, NOT_FOUND);
    }
    return declineInvitation(c, auth.userId, invitation);
  });

  app.post("/api/invitations/by-id/:invitationId/accept", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const invitation = await findById(c, c.req.param("invitationId"));
    if (!invitation) {
      return jsonError(c, 404, NOT_FOUND);
    }
    return acceptInvitation(c, auth.userId, invitation);
  });

  app.post("/api/invitations/by-id/:invitationId/decline", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const invitation = await findById(c, c.req.param("invitationId"));
    if (!invitation) {
      return jsonError(c, 404, NOT_FOUND);
    }
    return declineInvitation(c, auth.userId, invitation);
  });
}

/** The invitation behind a link token, when its project still exists. */
async function findByToken(c: AppContext, token: string): Promise<InvitationDetail | undefined> {
  const tokenHash = await hashInvitationToken(token);
  return visibleInvitation(c, eq(projectInvitation.tokenHash, tokenHash));
}

/** The invitation with the given id, when its project still exists. */
async function findById(
  c: AppContext,
  invitationId: string,
): Promise<InvitationDetail | undefined> {
  return visibleInvitation(c, eq(projectInvitation.id, invitationId));
}

async function visibleInvitation(
  c: AppContext,
  condition: SQL,
): Promise<InvitationDetail | undefined> {
  const found = await findInvitationDetail(getDb(c.env), condition);
  return found && found.projectDeletedAt === null ? found : undefined;
}

function toInviter(env: Env, invitation: InvitationDetail): InviterInfo {
  return {
    name: invitation.inviterName,
    avatarUrl: avatarPublicUrl(env, invitation.inviterAvatarFilename),
  };
}

/**
 * Creates the membership (or raises an existing one to the invited role) and marks the
 * invitation accepted, in one batch. Repeating an accept by the same member succeeds.
 */
async function acceptInvitation(
  c: AppContext,
  userId: string,
  invitation: InvitationDetail,
): Promise<Response> {
  const db = getDb(c.env);
  const account = await findAccount(db, userId);
  if (!account) {
    return jsonError(c, 404, "User not found");
  }
  if (normalizeEmail(account.email) !== invitation.email) {
    return jsonError(c, 403, WRONG_EMAIL);
  }

  const now = new Date();
  const membership = await findMembershipRow(db, invitation.projectId, userId);
  const activeRole = membership && membership.deletedAt === null ? membership.role : null;

  switch (invitationStatus(invitation, now)) {
    case "accepted":
      if (activeRole !== null) {
        const body: AcceptInvitationResponse = {
          projectId: invitation.projectId,
          role: activeRole as ProjectRole,
        };
        return c.json(body, 200);
      }
      return jsonError(c, 409, "This invitation has already been accepted");
    case "revoked":
      return jsonError(c, 410, "This invitation was revoked");
    case "expired":
      return jsonError(c, 410, "This invitation has expired");
    case "pending":
      break;
  }

  const role = roleAfterAccept(activeRole, invitation.role as InvitableRole);
  try {
    await db.batch([
      db
        .insert(projectUserMember)
        .values({
          id: createId(),
          userId,
          projectId: invitation.projectId,
          role,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [projectUserMember.userId, projectUserMember.projectId],
          set: { role, deletedAt: null, updatedAt: now },
        }),
      db
        .update(projectInvitation)
        .set({ acceptedAt: now })
        .where(
          and(
            eq(projectInvitation.id, invitation.id),
            isNull(projectInvitation.acceptedAt),
            isNull(projectInvitation.revokedAt),
          ),
        ),
    ]);
  } catch (error) {
    logger.error("[sharing/invitations] Error accepting invitation:", error);
    return jsonError(c, 500, "Unable to accept invitation");
  }

  notifyMembersChanged(c, invitation.projectId);
  const body: AcceptInvitationResponse = { projectId: invitation.projectId, role };
  return c.json(body, 200);
}

/** Marks an open invitation declined (stored as revoked). Declining twice is harmless. */
async function declineInvitation(
  c: AppContext,
  userId: string,
  invitation: InvitationDetail,
): Promise<Response> {
  const db = getDb(c.env);
  const account = await findAccount(db, userId);
  if (!account) {
    return jsonError(c, 404, "User not found");
  }
  if (normalizeEmail(account.email) !== invitation.email) {
    return jsonError(c, 403, WRONG_EMAIL);
  }

  const status = invitationStatus(invitation, new Date());
  if (status === "accepted") {
    return jsonError(c, 409, "This invitation has already been accepted");
  }
  if (status === "revoked") {
    return c.json({ success: true }, 200);
  }

  try {
    await db
      .update(projectInvitation)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(projectInvitation.id, invitation.id),
          isNull(projectInvitation.acceptedAt),
          isNull(projectInvitation.revokedAt),
        ),
      );
  } catch (error) {
    logger.error("[sharing/invitations] Error declining invitation:", error);
    return jsonError(c, 500, "Unable to decline invitation");
  }

  return c.json({ success: true }, 200);
}
