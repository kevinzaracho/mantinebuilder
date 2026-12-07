import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import type { Hono } from "hono";
import type { AdminProjectDetail, AdminProjectListItem } from "@shared/types";
import { getDb } from "../../db/client";
import { page, project, projectUserMember, theme, user } from "../../db/schema";
import type { AppEnv } from "../../env";
import { avatarPublicUrl } from "../../lib/avatars";
import { containsPattern, paginate, parsePaging, requireAdmin } from "./common";

/** Admin project list and detail. Soft-deleted projects, members, themes and pages are hidden. */
export function registerAdminProjectRoutes(app: Hono<AppEnv>): void {
  app.get("/api/admin/projects", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const url = new URL(c.req.url);
    const paging = parsePaging(url);
    const search = url.searchParams.get("search")?.trim() || undefined;
    const where = and(isNull(project.deletedAt), search ? searchProjects(search) : undefined);
    const db = getDb(c.env);

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          id: project.id,
          name: project.name,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
          ownerUsername: sql<
            string | null
          >`(select u."username" from "ProjectUserMember" as m inner join "User" as u on u."id" = m."userId" where m."projectId" = "Project"."id" and m."role" = 'owner' and m."deletedAt" is null order by m."createdAt" asc limit 1)`,
          memberCount: sql<number>`(select count(*) from "ProjectUserMember" as m where m."projectId" = "Project"."id" and m."deletedAt" is null)`,
          themeCount: sql<number>`(select count(*) from "Theme" as t where t."projectId" = "Project"."id" and t."deletedAt" is null)`,
          pageCount: sql<number>`(select count(*) from "Page" as g where g."projectId" = "Project"."id" and g."deletedAt" is null)`,
        })
        .from(project)
        .where(where)
        .orderBy(desc(project.updatedAt))
        .limit(paging.pageSize)
        .offset(paging.offset),
      db.select({ value: count() }).from(project).where(where),
    ]);

    const items: AdminProjectListItem[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      ownerUsername: row.ownerUsername ?? "—",
      memberCount: Number(row.memberCount),
      themeCount: Number(row.themeCount),
      pageCount: Number(row.pageCount),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));

    return c.json(paginate(items, totalRow?.value ?? 0, paging), 200);
  });

  app.get("/api/admin/projects/:projectId", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const projectId = c.req.param("projectId");
    const db = getDb(c.env);

    const row = await db
      .select({
        id: project.id,
        name: project.name,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      })
      .from(project)
      .where(and(eq(project.id, projectId), isNull(project.deletedAt)))
      .get();
    if (!row) {
      return c.json({ error: true, message: "Project not found" }, 404);
    }

    const [members, themes, pages] = await Promise.all([
      db
        .select({
          role: projectUserMember.role,
          username: user.username,
          email: user.email,
          avatarFilename: user.avatarFilename,
        })
        .from(projectUserMember)
        .innerJoin(user, eq(user.id, projectUserMember.userId))
        .where(and(eq(projectUserMember.projectId, projectId), isNull(projectUserMember.deletedAt)))
        .orderBy(projectUserMember.createdAt),
      db
        .select({ id: theme.id, name: theme.name, updatedAt: theme.updatedAt })
        .from(theme)
        .where(and(eq(theme.projectId, projectId), isNull(theme.deletedAt)))
        .orderBy(desc(theme.updatedAt)),
      db
        .select({ id: page.id, name: page.name, updatedAt: page.updatedAt })
        .from(page)
        .where(and(eq(page.projectId, projectId), isNull(page.deletedAt)))
        .orderBy(desc(page.updatedAt)),
    ]);

    const detail: AdminProjectDetail = {
      id: row.id,
      name: row.name,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      members: members.map((member) => ({
        username: member.username,
        email: member.email,
        role: member.role,
        avatarUrl: avatarPublicUrl(c.env, member.avatarFilename),
      })),
      themes: themes.map((item) => ({
        id: item.id,
        name: item.name,
        updatedAt: item.updatedAt.toISOString(),
      })),
      pages: pages.map((item) => ({
        id: item.id,
        name: item.name,
        updatedAt: item.updatedAt.toISOString(),
      })),
    };

    return c.json(detail, 200);
  });
}

function searchProjects(search: string) {
  const pattern = containsPattern(search.toLowerCase());
  return sql`lower(${project.name}) like ${pattern} escape '!'`;
}
