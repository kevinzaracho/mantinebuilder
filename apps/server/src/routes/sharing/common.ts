import { and, eq, isNull } from "drizzle-orm";
import type { ZodError } from "zod";
import type { ProjectRole } from "@shared/roles";
import { getDb, type Db } from "../../db/client";
import { project, projectUserMember } from "../../db/schema";
import type { AppContext } from "../../env";
import { checkProjectAccess } from "../../lib/access";
import { randomToken, sha256Base64Url } from "../../lib/crypto";
import { logger } from "../../lib/logger";
import { notifyRoom } from "../../lib/room-notify";

/**
 * Shared plumbing for the sharing routes: error bodies, the project access guard, token helpers
 * and the realtime notification after membership changes.
 */

/** Statuses the sharing routes answer with. Same `{ error, message }` body as the rest of the API. */
export type SharingErrorStatus = 400 | 401 | 403 | 404 | 409 | 410 | 500;

export function jsonError(c: AppContext, status: SharingErrorStatus, message: string): Response {
  return c.json({ error: true, message }, status);
}

/** Same 400 body as the other routes that validate a JSON body. */
export function invalidRequest(c: AppContext, error: ZodError): Response {
  return c.json({ error: true, message: "Invalid request data", details: error }, 400);
}

export type ProjectGuard = { ok: true; role: ProjectRole } | { ok: false; response: Response };

/**
 * Membership and minimum role, then the project must still exist. Non-members get the same
 * 403 "Not a member of this project" as the other mutating project routes, and a too-low role
 * gets 403 "Requires <role> role".
 */
export async function requireProjectAccess(
  c: AppContext,
  userId: string,
  projectId: string,
  minimumRole?: ProjectRole,
): Promise<ProjectGuard> {
  const db = getDb(c.env);
  const access = await checkProjectAccess(db, userId, projectId, minimumRole);
  if (!access.allowed) {
    return { ok: false, response: jsonError(c, access.status, access.message) };
  }

  const existing = await db
    .select({ id: project.id })
    .from(project)
    .where(and(eq(project.id, projectId), isNull(project.deletedAt)))
    .get();
  if (!existing) {
    return { ok: false, response: jsonError(c, 404, "Project not found") };
  }

  return { ok: true, role: access.role as ProjectRole };
}

export interface MembershipRow {
  role: string;
  deletedAt: Date | null;
}

/** The membership row of a user in a project, including a soft-deleted one. */
export async function findMembershipRow(
  db: Db,
  projectId: string,
  userId: string,
): Promise<MembershipRow | undefined> {
  return db
    .select({ role: projectUserMember.role, deletedAt: projectUserMember.deletedAt })
    .from(projectUserMember)
    .where(and(eq(projectUserMember.projectId, projectId), eq(projectUserMember.userId, userId)))
    .get();
}

/** Active membership only: a removed member is treated as not a member. */
export async function findActiveMembership(
  db: Db,
  projectId: string,
  userId: string,
): Promise<{ role: string } | undefined> {
  const row = await findMembershipRow(db, projectId, userId);
  return row && row.deletedAt === null ? { role: row.role } : undefined;
}

export interface NewInvitationToken {
  /** Raw token, only ever sent in the invitation link. */
  token: string;
  /** Base64url SHA-256 of the token, the only form stored. */
  tokenHash: string;
}

/** 32 random bytes, base64url encoded. The database keeps the SHA-256 only. */
export async function newInvitationToken(): Promise<NewInvitationToken> {
  const token = randomToken(32);
  return { token, tokenHash: await sha256Base64Url(token) };
}

/** Hash of a token from a URL, for looking up the invitation it belongs to. */
export function hashInvitationToken(token: string): Promise<string> {
  return sha256Base64Url(token);
}

/** Lowercase form used to compare an account email with an invitation address. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Tells the project's realtime room that its members changed. The call is handed to
 * `waitUntil` when the Workers execution context exists, and it never fails the request.
 */
export function notifyMembersChanged(c: AppContext, projectId: string): void {
  const task = notifyRoom(c.env, projectId, { kind: "members-changed" }).catch((error: unknown) => {
    logger.error("[sharing] Realtime notify failed:", error);
  });
  try {
    c.executionCtx.waitUntil(task);
  } catch {
    // No execution context outside the Workers runtime (tests). The task is already running.
  }
}
