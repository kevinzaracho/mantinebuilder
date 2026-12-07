import { and, asc, count, desc, eq, isNull, sql } from "drizzle-orm";
import type { Hono } from "hono";
import type { AdminUserDetail, AdminUserListItem } from "@shared/types";
import { getDb } from "../../db/client";
import { project, projectUserMember, session, user } from "../../db/schema";
import type { AppEnv } from "../../env";
import { avatarPublicUrl } from "../../lib/avatars";
import { containsPattern, paginate, parsePaging, requireAdmin } from "./common";

/** Admin user list and detail. Soft-deleted users are hidden, as in the Node server. */
export function registerAdminUserRoutes(app: Hono<AppEnv>): void {
  app.get("/api/admin/users", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const url = new URL(c.req.url);
    const paging = parsePaging(url);
    const search = url.searchParams.get("search")?.trim() || undefined;
    const where = and(isNull(user.deletedAt), search ? searchUsers(search) : undefined);
    const db = getDb(c.env);

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          id: user.id,
          username: user.username,
          email: user.email,
          avatarFilename: user.avatarFilename,
          createdAt: user.createdAt,
          projectCount: sql<number>`(select count(*) from "ProjectUserMember" as m inner join "Project" as p on p."id" = m."projectId" where m."userId" = "User"."id" and m."deletedAt" is null and p."deletedAt" is null)`,
        })
        .from(user)
        .where(where)
        .orderBy(desc(user.createdAt))
        .limit(paging.pageSize)
        .offset(paging.offset),
      db.select({ value: count() }).from(user).where(where),
    ]);

    const items: AdminUserListItem[] = rows.map((row) => ({
      id: row.id,
      username: row.username,
      email: row.email,
      avatarUrl: avatarPublicUrl(c.env, row.avatarFilename),
      createdAt: row.createdAt.toISOString(),
      projectCount: Number(row.projectCount),
    }));

    return c.json(paginate(items, totalRow?.value ?? 0, paging), 200);
  });

  app.get("/api/admin/users/:userId", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const userId = c.req.param("userId");
    const db = getDb(c.env);

    const row = await db
      .select({
        id: user.id,
        username: user.username,
        email: user.email,
        avatarFilename: user.avatarFilename,
        locale: user.locale,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
      .from(user)
      .where(and(eq(user.id, userId), isNull(user.deletedAt)))
      .get();
    if (!row) {
      return c.json({ error: true, message: "User not found" }, 404);
    }

    // Memberships and projects that were soft-deleted are not shown.
    const memberships = await db
      .select({
        role: projectUserMember.role,
        projectId: project.id,
        projectName: project.name,
        projectCreatedAt: project.createdAt,
      })
      .from(projectUserMember)
      .innerJoin(project, eq(project.id, projectUserMember.projectId))
      .where(
        and(
          eq(projectUserMember.userId, userId),
          isNull(projectUserMember.deletedAt),
          isNull(project.deletedAt),
        ),
      )
      .orderBy(asc(projectUserMember.createdAt));

    const [sessionRow] = await db
      .select({ value: count() })
      .from(session)
      .where(eq(session.userId, userId));

    const detail: AdminUserDetail = {
      id: row.id,
      username: row.username,
      email: row.email,
      avatarUrl: avatarPublicUrl(c.env, row.avatarFilename),
      locale: row.locale,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      projects: memberships.map((membership) => ({
        id: membership.projectId,
        name: membership.projectName,
        role: membership.role,
        createdAt: membership.projectCreatedAt.toISOString(),
      })),
      sessionCount: sessionRow?.value ?? 0,
    };

    return c.json(detail, 200);
  });
}

function searchUsers(search: string) {
  const pattern = containsPattern(search.toLowerCase());
  return sql`(lower(${user.username}) like ${pattern} escape '!' or lower(${user.email}) like ${pattern} escape '!')`;
}
