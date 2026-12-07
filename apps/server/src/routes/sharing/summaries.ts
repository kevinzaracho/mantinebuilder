import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { ProjectMemberSummary } from "@shared/types/sharing";
import { getDb } from "../../db/client";
import { project, projectUserMember, user } from "../../db/schema";
import type { Env } from "../../env";
import { avatarPublicUrl } from "../../lib/avatars";

/** Avatars shown on a project card. */
export const LIST_MEMBER_PREVIEW_SIZE = 5;

export interface ProjectMemberPreview {
  /** Active members, all of them. */
  memberCount: number;
  /** The first members, owner first, then by when they joined. */
  members: ProjectMemberSummary[];
}

/**
 * Member previews for every project the user belongs to, keyed by project id. One query: the
 * user's memberships joined to every active member of those projects. Ordered owner first.
 */
export async function loadProjectMemberSummaries(
  env: Env,
  userId: string,
): Promise<Map<string, ProjectMemberPreview>> {
  const db = getDb(env);
  const mine = alias(projectUserMember, "list_mine");
  const member = alias(projectUserMember, "list_member");
  const rows = await db
    .select({
      projectId: member.projectId,
      userId: member.userId,
      username: user.username,
      avatarFilename: user.avatarFilename,
    })
    .from(mine)
    .innerJoin(project, and(eq(project.id, mine.projectId), isNull(project.deletedAt)))
    .innerJoin(member, and(eq(member.projectId, mine.projectId), isNull(member.deletedAt)))
    .innerJoin(user, and(eq(user.id, member.userId), isNull(user.deletedAt)))
    .where(and(eq(mine.userId, userId), isNull(mine.deletedAt)))
    .orderBy(sql`case when ${member.role} = 'owner' then 0 else 1 end`, asc(member.createdAt));

  const previews = new Map<string, ProjectMemberPreview>();
  for (const row of rows) {
    const preview = previews.get(row.projectId) ?? { memberCount: 0, members: [] };
    preview.memberCount += 1;
    if (preview.members.length < LIST_MEMBER_PREVIEW_SIZE) {
      preview.members.push({
        userId: row.userId,
        username: row.username,
        avatarUrl: avatarPublicUrl(env, row.avatarFilename),
      });
    }
    previews.set(row.projectId, preview);
  }
  return previews;
}
