import { and, asc, desc, eq, inArray, isNull, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { Db } from "../../db/client";
import { project, projectInvitation, projectUserMember, user } from "../../db/schema";

/** Read helpers for the sharing routes. Each one answers one question about D1 rows. */

const inviter = alias(user, "inviter");

export interface MemberRow {
  userId: string;
  role: string;
  joinedAt: Date;
  username: string;
  email: string;
  avatarFilename: string | null;
}

/** Active members of a project whose accounts are not deleted, oldest membership first. */
export function loadMemberRows(db: Db, projectId: string): Promise<MemberRow[]> {
  return db
    .select({
      userId: projectUserMember.userId,
      role: projectUserMember.role,
      joinedAt: projectUserMember.createdAt,
      username: user.username,
      email: user.email,
      avatarFilename: user.avatarFilename,
    })
    .from(projectUserMember)
    .innerJoin(user, and(eq(user.id, projectUserMember.userId), isNull(user.deletedAt)))
    .where(and(eq(projectUserMember.projectId, projectId), isNull(projectUserMember.deletedAt)))
    .orderBy(asc(projectUserMember.createdAt));
}

export interface InvitationRow {
  id: string;
  email: string;
  role: string;
  invitedById: string | null;
  createdAt: Date;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  invitedByName: string | null;
}

/** Invitations of a project that are neither accepted nor revoked, newest first. */
export function loadOpenInvitationRows(db: Db, projectId: string): Promise<InvitationRow[]> {
  return db
    .select({
      id: projectInvitation.id,
      email: projectInvitation.email,
      role: projectInvitation.role,
      invitedById: projectInvitation.invitedById,
      createdAt: projectInvitation.createdAt,
      expiresAt: projectInvitation.expiresAt,
      acceptedAt: projectInvitation.acceptedAt,
      revokedAt: projectInvitation.revokedAt,
      invitedByName: inviter.username,
    })
    .from(projectInvitation)
    .leftJoin(inviter, eq(inviter.id, projectInvitation.invitedById))
    .where(
      and(
        eq(projectInvitation.projectId, projectId),
        isNull(projectInvitation.acceptedAt),
        isNull(projectInvitation.revokedAt),
      ),
    )
    .orderBy(desc(projectInvitation.createdAt));
}

/** One invitation with the project name and the inviter's public fields. */
export interface InvitationDetail {
  id: string;
  projectId: string;
  email: string;
  role: string;
  invitedById: string | null;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
  projectName: string;
  projectDeletedAt: Date | null;
  inviterName: string | null;
  inviterAvatarFilename: string | null;
}

/** Looks up an invitation by a condition on ProjectInvitation (token hash or id). */
export function findInvitationDetail(
  db: Db,
  condition: SQL | undefined,
): Promise<InvitationDetail | undefined> {
  return db
    .select({
      id: projectInvitation.id,
      projectId: projectInvitation.projectId,
      email: projectInvitation.email,
      role: projectInvitation.role,
      invitedById: projectInvitation.invitedById,
      acceptedAt: projectInvitation.acceptedAt,
      revokedAt: projectInvitation.revokedAt,
      expiresAt: projectInvitation.expiresAt,
      projectName: project.name,
      projectDeletedAt: project.deletedAt,
      inviterName: inviter.username,
      inviterAvatarFilename: inviter.avatarFilename,
    })
    .from(projectInvitation)
    .innerJoin(project, eq(project.id, projectInvitation.projectId))
    .leftJoin(inviter, eq(inviter.id, projectInvitation.invitedById))
    .where(condition)
    .get();
}

/** An invitation that belongs to a given project, or undefined. */
export function findInvitationInProject(
  db: Db,
  projectId: string,
  invitationId: string,
): Promise<
  | {
      id: string;
      role: string;
      invitedById: string | null;
      acceptedAt: Date | null;
      revokedAt: Date | null;
      email: string;
    }
  | undefined
> {
  return db
    .select({
      id: projectInvitation.id,
      role: projectInvitation.role,
      invitedById: projectInvitation.invitedById,
      acceptedAt: projectInvitation.acceptedAt,
      revokedAt: projectInvitation.revokedAt,
      email: projectInvitation.email,
    })
    .from(projectInvitation)
    .where(and(eq(projectInvitation.id, invitationId), eq(projectInvitation.projectId, projectId)))
    .get();
}

/** Accounts (not deleted) whose email matches one of the given lowercase addresses. */
export function loadAccountsByEmail(
  db: Db,
  emails: string[],
): Promise<Array<{ id: string; email: string; locale: string }>> {
  if (emails.length === 0) {
    return Promise.resolve([]);
  }
  return db
    .select({ id: user.id, email: user.email, locale: user.locale })
    .from(user)
    .where(and(inArray(sql`lower(${user.email})`, emails), isNull(user.deletedAt)));
}

/** The caller's account fields used in emails and the invite preview. */
export function findAccount(
  db: Db,
  userId: string,
): Promise<
  | { id: string; username: string; email: string; locale: string; avatarFilename: string | null }
  | undefined
> {
  return db
    .select({
      id: user.id,
      username: user.username,
      email: user.email,
      locale: user.locale,
      avatarFilename: user.avatarFilename,
    })
    .from(user)
    .where(eq(user.id, userId))
    .get();
}

export async function findProjectName(db: Db, projectId: string): Promise<string | undefined> {
  const row = await db
    .select({ name: project.name })
    .from(project)
    .where(and(eq(project.id, projectId), isNull(project.deletedAt)))
    .get();
  return row?.name;
}

/** Role of the project's owner row, used to order members (owner first). */
export function roleRank(role: string): number {
  return role === "owner" ? 0 : 1;
}
