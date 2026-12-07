import { and, eq, isNull } from "drizzle-orm";
import { ProjectRole, hasMinimumRole } from "@shared/roles";
import type { Db } from "../db/client";
import { projectUserMember } from "../db/schema";

/** Role of a user in a project, or null when they are not a (non-deleted) member. */
export async function getProjectRole(
  db: Db,
  userId: string,
  projectId: string,
): Promise<string | null> {
  const row = await db
    .select({ role: projectUserMember.role })
    .from(projectUserMember)
    .where(
      and(
        eq(projectUserMember.userId, userId),
        eq(projectUserMember.projectId, projectId),
        isNull(projectUserMember.deletedAt),
      ),
    )
    .get();
  return row?.role ?? null;
}

export type ProjectAccess =
  | { allowed: true; role: string }
  | { allowed: false; status: 403; message: string };

/**
 * Checks membership and, when given, the minimum role. Ports `withProjectAuth` from the Node
 * server: a missing membership is 403 "Not a member of this project", a too-low role is 403
 * "Requires <role> role".
 */
export async function checkProjectAccess(
  db: Db,
  userId: string,
  projectId: string,
  minimumRole?: ProjectRole,
): Promise<ProjectAccess> {
  const role = await getProjectRole(db, userId, projectId);
  if (!role) {
    return { allowed: false, status: 403, message: "Not a member of this project" };
  }
  if (minimumRole && !hasMinimumRole(role, minimumRole)) {
    return { allowed: false, status: 403, message: `Requires ${minimumRole} role` };
  }
  return { allowed: true, role };
}
