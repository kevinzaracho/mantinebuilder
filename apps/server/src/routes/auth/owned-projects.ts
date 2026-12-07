import { and, asc, eq, isNull, ne } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { ProjectRole } from "@shared/roles";
import type { Db } from "../../db/client";
import { pendingEmailChange, project, projectUserMember, session, user } from "../../db/schema";

/** What deleting an account does to one project it owned. */
export type OwnedProjectOutcome =
  /** Another active owner remains: the account's membership ends, the project stays. */
  | { kind: "co-owned"; projectId: string }
  /** No other owner: the longest-standing active editor becomes the owner. */
  | { kind: "handed-over"; projectId: string; newOwnerId: string }
  /** No other owner and no active editor: the project is soft-deleted. */
  | { kind: "deleted"; projectId: string };

export interface AccountDeletionPlan {
  /** Every write of the deletion, in one D1 batch: the account, its sessions, its project hand-over. */
  batch: [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]];
  /** Per project, for the room notices (members-changed closes sockets the change cut off). */
  outcomes: OwnedProjectOutcome[];
}

/**
 * Builds the writes for an account deletion. The account is soft-deleted, its sessions and pending
 * email change are removed, and every project it owns is released:
 *
 * - another active owner remains: the account's membership is soft-deleted;
 * - otherwise the active editor with the earliest membership (the longest-standing one) becomes
 *   owner, and the account's membership is soft-deleted;
 * - otherwise the project is soft-deleted, so nobody keeps working in an ownerless project.
 *
 * Deleted accounts never receive ownership. Reads happen before the batch; the batch is atomic.
 */
export async function planAccountDeletion(
  db: Db,
  userId: string,
  now: Date,
): Promise<AccountDeletionPlan> {
  const owned = await db
    .select({ projectId: projectUserMember.projectId })
    .from(projectUserMember)
    .innerJoin(project, eq(project.id, projectUserMember.projectId))
    .where(
      and(
        eq(projectUserMember.userId, userId),
        eq(projectUserMember.role, ProjectRole.OWNER),
        isNull(projectUserMember.deletedAt),
        isNull(project.deletedAt),
      ),
    );

  const batch: [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]] = [
    db.update(user).set({ deletedAt: now }).where(eq(user.id, userId)),
    db.delete(session).where(eq(session.userId, userId)),
    db.delete(pendingEmailChange).where(eq(pendingEmailChange.userId, userId)),
  ];
  const outcomes: OwnedProjectOutcome[] = [];

  for (const { projectId } of owned) {
    const ownMembership = db
      .update(projectUserMember)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(
          eq(projectUserMember.userId, userId),
          eq(projectUserMember.projectId, projectId),
          isNull(projectUserMember.deletedAt),
        ),
      );

    const coOwner = await db
      .select({ userId: projectUserMember.userId })
      .from(projectUserMember)
      .innerJoin(user, eq(user.id, projectUserMember.userId))
      .where(
        and(
          eq(projectUserMember.projectId, projectId),
          eq(projectUserMember.role, ProjectRole.OWNER),
          ne(projectUserMember.userId, userId),
          isNull(projectUserMember.deletedAt),
          isNull(user.deletedAt),
        ),
      )
      .limit(1)
      .get();
    if (coOwner) {
      batch.push(ownMembership);
      outcomes.push({ kind: "co-owned", projectId });
      continue;
    }

    const heir = await db
      .select({ id: projectUserMember.id, userId: projectUserMember.userId })
      .from(projectUserMember)
      .innerJoin(user, eq(user.id, projectUserMember.userId))
      .where(
        and(
          eq(projectUserMember.projectId, projectId),
          eq(projectUserMember.role, ProjectRole.EDITOR),
          isNull(projectUserMember.deletedAt),
          isNull(user.deletedAt),
        ),
      )
      .orderBy(asc(projectUserMember.createdAt), asc(projectUserMember.id))
      .limit(1)
      .get();

    if (heir) {
      batch.push(
        db
          .update(projectUserMember)
          .set({ role: ProjectRole.OWNER, updatedAt: now })
          .where(eq(projectUserMember.id, heir.id)),
        ownMembership,
      );
      outcomes.push({ kind: "handed-over", projectId, newOwnerId: heir.userId });
    } else {
      batch.push(
        db.update(project).set({ deletedAt: now, updatedAt: now }).where(eq(project.id, projectId)),
        ownMembership,
      );
      outcomes.push({ kind: "deleted", projectId });
    }
  }

  return { batch, outcomes };
}
