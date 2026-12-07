import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { Hono } from "hono";
import { ProjectRole } from "@shared/roles";
import {
  NewProjectSchema,
  RenameProjectSchema,
  SetHomePageSchema,
  ViewProjectSchema,
} from "@shared/schemas/projects";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { page as pageTable, project, projectUserMember, theme, user } from "../../db/schema";
import type { AppEnv } from "../../env";
import { avatarPublicUrl } from "../../lib/avatars";
import { logger } from "../../lib/logger";
import { scheduleRoomNotify } from "../../lib/room-notify";
import { enforceProjectLimit, rollBackOverLimitProject } from "../plans/usage";
import { loadProjectMemberSummaries } from "../sharing/summaries";
import {
  authenticate,
  isMember,
  jsonError,
  parseJsonBody,
  requireBodyProjectAccess,
} from "./guards";

/** Project routes: /api/projects/{new,list,details,rename}. */
export function registerProjectsRoutes(app: Hono<AppEnv>): void {
  app.post("/api/projects/new", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonBody(c, NewProjectSchema);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }

    // Owned-projects limit of the user's plan (PLAN_LIMIT_PROJECTS, see routes/plans/usage.ts).
    const overLimit = await enforceProjectLimit(c, auth.userId);
    if (overLimit) return overLimit;

    const db = getDb(c.env);
    const projectId = createId();
    const now = new Date();
    try {
      await db.batch([
        db
          .insert(project)
          .values({ id: projectId, name: parsed.data.name, createdAt: now, updatedAt: now }),
        db.insert(projectUserMember).values({
          id: createId(),
          userId: auth.userId,
          projectId,
          role: ProjectRole.OWNER,
          createdAt: now,
          updatedAt: now,
        }),
      ]);
    } catch (error) {
      logger.error("[projects/new] Error creating project:", error);
      return jsonError(c, 500, "Failed to create project");
    }

    // A racing request may have passed the check above at the same time: count again now that
    // this project is in, and remove it again when the user is over the limit.
    try {
      const overLimitAfterInsert = await rollBackOverLimitProject(c, auth.userId, projectId);
      if (overLimitAfterInsert) return overLimitAfterInsert;
    } catch (error) {
      logger.error("[projects/new] Error checking the project limit:", error);
      return jsonError(c, 500, "Failed to create project");
    }

    return c.json({ id: projectId, name: parsed.data.name }, 201);
  });

  app.get("/api/projects/list", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const db = getDb(c.env);
    const rows = await db
      .select({
        id: project.id,
        name: project.name,
        updatedAt: project.updatedAt,
        role: projectUserMember.role,
        currentThemeId: theme.id,
        currentThemeName: theme.name,
      })
      .from(projectUserMember)
      .innerJoin(project, eq(project.id, projectUserMember.projectId))
      .leftJoin(theme, eq(theme.id, project.currentThemeId))
      .where(
        and(
          eq(projectUserMember.userId, auth.userId),
          isNull(projectUserMember.deletedAt),
          isNull(project.deletedAt),
        ),
      )
      .orderBy(desc(project.updatedAt));

    // Sharing fields for the project cards: the caller's role again as `role`, plus member count
    // and avatars. Added alongside the existing fields, which are unchanged.
    const previews = await loadProjectMemberSummaries(c.env, auth.userId);
    return c.json(
      rows.map((row) => {
        const preview = previews.get(row.id);
        return {
          id: row.id,
          name: row.name,
          yourRole: row.role,
          role: row.role,
          updatedAt: row.updatedAt.toISOString(),
          currentTheme: row.currentThemeId
            ? { id: row.currentThemeId, name: row.currentThemeName ?? "" }
            : null,
          memberCount: preview?.memberCount ?? 0,
          members: preview?.members ?? [],
        };
      }),
      200,
    );
  });

  app.get("/api/projects/details", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = ViewProjectSchema.safeParse({ projectId: c.req.query("projectId") ?? null });
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const projectId = parsed.data.projectId;

    if (!(await isMember(c, auth.userId, projectId))) {
      return jsonError(c, 404, "Project not found");
    }

    const db = getDb(c.env);
    const found = await db
      .select({
        id: project.id,
        name: project.name,
        homePageId: project.homePageId,
        currentThemeId: project.currentThemeId,
      })
      .from(project)
      .where(and(eq(project.id, projectId), isNull(project.deletedAt)))
      .get();
    if (!found) {
      return jsonError(c, 404, "Project not found");
    }

    const memberRows = await db
      .select({
        role: projectUserMember.role,
        userId: projectUserMember.userId,
        username: user.username,
        avatarFilename: user.avatarFilename,
      })
      .from(projectUserMember)
      .innerJoin(user, eq(user.id, projectUserMember.userId))
      .where(and(eq(projectUserMember.projectId, projectId), isNull(projectUserMember.deletedAt)))
      .orderBy(asc(projectUserMember.createdAt));

    const currentTheme = found.currentThemeId
      ? await db
          .select({ id: theme.id, name: theme.name })
          .from(theme)
          .where(eq(theme.id, found.currentThemeId))
          .get()
      : undefined;

    const yourMembership = memberRows.find((member) => member.userId === auth.userId);
    const otherMembers = memberRows
      .filter((member) => member.userId !== auth.userId)
      .map((member) => {
        const avatarUrl = avatarPublicUrl(c.env, member.avatarFilename);
        return {
          username: member.username,
          role: member.role,
          ...(avatarUrl ? { avatarUrl } : {}),
        };
      });

    return c.json(
      {
        projectId: found.id,
        name: found.name,
        yourRole: yourMembership?.role ?? "",
        members: otherMembers,
        currentTheme: currentTheme ? { id: currentTheme.id, name: currentTheme.name } : null,
        homePageId: found.homePageId ?? null,
      },
      200,
    );
  });

  app.put("/api/projects/rename", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireBodyProjectAccess(c, auth.userId, ProjectRole.OWNER);
    if (!access.ok) return access.response;

    const parsed = await parseJsonBody(c, RenameProjectSchema);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }

    const db = getDb(c.env);
    const existing = await db
      .select({ id: project.id })
      .from(project)
      .where(and(eq(project.id, access.projectId), isNull(project.deletedAt)))
      .get();
    if (!existing) {
      return jsonError(c, 404, "Project not found");
    }

    try {
      const updated = await db
        .update(project)
        .set({ name: parsed.data.name, updatedAt: new Date() })
        .where(eq(project.id, access.projectId))
        .returning({ id: project.id, name: project.name, updatedAt: project.updatedAt })
        .get();
      if (!updated) {
        return jsonError(c, 500, "Unable to rename project");
      }
      return c.json(
        { id: updated.id, name: updated.name, updatedAt: updated.updatedAt.toISOString() },
        200,
      );
    } catch (error) {
      logger.error("[projects/rename] Error updating project:", error);
      return jsonError(c, 500, "Unable to rename project");
    }
  });

  app.put("/api/projects/set-home", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireBodyProjectAccess(c, auth.userId, ProjectRole.EDITOR);
    if (!access.ok) return access.response;

    const parsed = await parseJsonBody(c, SetHomePageSchema);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const { pageId } = parsed.data;
    const db = getDb(c.env);

    // A home page must be a live page of this same project.
    if (pageId) {
      let page: { id: string; projectId: string } | undefined;
      try {
        page = await db
          .select({ id: pageTable.id, projectId: pageTable.projectId })
          .from(pageTable)
          .where(and(eq(pageTable.id, pageId), isNull(pageTable.deletedAt)))
          .get();
      } catch (error) {
        logger.error("[projects/set-home] Error checking page:", error);
        return jsonError(c, 500, "Unable to set home page");
      }
      if (!page || page.projectId !== access.projectId) {
        return jsonError(c, 404, "Page not found in this project");
      }
    }

    try {
      await db
        .update(project)
        .set({ homePageId: pageId, updatedAt: new Date() })
        .where(eq(project.id, access.projectId));
    } catch (error) {
      logger.error("[projects/set-home] Error updating project:", error);
      return jsonError(c, 500, "Unable to set home page");
    }

    return c.json({ homePageId: pageId }, 200);
  });

  app.delete("/api/projects/delete", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireBodyProjectAccess(c, auth.userId, ProjectRole.OWNER);
    if (!access.ok) return access.response;

    const db = getDb(c.env);
    const existing = await db
      .select({ id: project.id })
      .from(project)
      .where(and(eq(project.id, access.projectId), isNull(project.deletedAt)))
      .get();
    if (!existing) {
      return jsonError(c, 404, "Project not found");
    }

    // Soft delete, as the Node server's prisma-soft-delete extension did.
    try {
      await db
        .update(project)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(eq(project.id, access.projectId));
    } catch (error) {
      logger.error("[projects/delete] Error deleting project:", error);
      return jsonError(c, 500, "Unable to delete project");
    }

    // A deleted project has no members any more, so the room closes every open socket (4003).
    scheduleRoomNotify(c, access.projectId, { kind: "members-changed" });
    return c.body(null, 204);
  });
}
