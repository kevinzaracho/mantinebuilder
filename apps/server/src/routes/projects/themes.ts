import { and, desc, eq, isNull } from "drizzle-orm";
import type { Hono } from "hono";
import { ProjectRole, hasMinimumRole } from "@shared/roles";
import { ListProjectThemesSchema } from "@shared/schemas/projects";
import {
  DeleteThemeSchema,
  GetThemeSchema,
  NewThemeSchema,
  UpdateThemeSchema,
} from "@shared/schemas/themes";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { project, theme } from "../../db/schema";
import type { AppEnv } from "../../env";
import { getProjectRole } from "../../lib/access";
import { shouldCreateSnapshot } from "../../lib/history";
import { logger } from "../../lib/logger";
import { scheduleRoomNotify } from "../../lib/room-notify";
import {
  authenticate,
  isMember,
  jsonError,
  parseJsonBody,
  requireBodyProjectAccess,
} from "./guards";
import {
  DEFAULT_THEME_JSON,
  latestThemeSnapshotAt,
  normalizeThemeJson,
  themeHistoryInsert,
  themeHistoryPrune,
} from "./theme-shared";

/** Theme routes: /api/projects/themes/{new,list,edit}. */
export function registerThemeRoutes(app: Hono<AppEnv>): void {
  app.post("/api/projects/themes/new", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    // Editors create themes, as they edit them; only deleting a theme stays with owners.
    const access = await requireBodyProjectAccess(c, auth.userId, ProjectRole.EDITOR);
    if (!access.ok) return access.response;

    const parsed = await parseJsonBody(c, NewThemeSchema);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const { name, json, setAsCurrentTheme } = parsed.data;

    const db = getDb(c.env);
    const existing = await db
      .select({ id: project.id })
      .from(project)
      .where(and(eq(project.id, access.projectId), isNull(project.deletedAt)))
      .get();
    if (!existing) {
      return jsonError(c, 404, "Project not found");
    }

    const themeId = createId();
    const now = new Date();
    try {
      await db.insert(theme).values({
        id: themeId,
        name,
        projectId: access.projectId,
        json: json ?? DEFAULT_THEME_JSON,
        createdAt: now,
        updatedAt: now,
      });
    } catch (error) {
      logger.error("[themes/new] Error creating theme:", error);
      return jsonError(c, 500, "Unable to create theme");
    }

    // The theme exists even if the project touch fails, as in the Node server.
    try {
      await db
        .update(project)
        .set(setAsCurrentTheme ? { currentThemeId: themeId, updatedAt: now } : { updatedAt: now })
        .where(eq(project.id, access.projectId));
    } catch (error) {
      logger.error("[themes/new] Error updating project:", error);
    }

    return c.json({ id: themeId, name, isCurrentTheme: setAsCurrentTheme }, 201);
  });

  app.get("/api/projects/themes/list", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = ListProjectThemesSchema.safeParse({
      projectId: c.req.query("projectId") ?? null,
    });
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const projectId = parsed.data.projectId;

    if (!(await isMember(c, auth.userId, projectId))) {
      return jsonError(c, 404, "Project not found");
    }

    const db = getDb(c.env);
    const existing = await db
      .select({ id: project.id })
      .from(project)
      .where(and(eq(project.id, projectId), isNull(project.deletedAt)))
      .get();
    if (!existing) {
      return jsonError(c, 404, "Project not found");
    }

    const rows = await db
      .select({ id: theme.id, name: theme.name, updatedAt: theme.updatedAt })
      .from(theme)
      .where(and(eq(theme.projectId, projectId), isNull(theme.deletedAt)))
      .orderBy(desc(theme.updatedAt));

    return c.json(
      rows.map((row) => ({ id: row.id, name: row.name, updatedAt: row.updatedAt.toISOString() })),
      200,
    );
  });

  app.get("/api/projects/themes/edit", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = GetThemeSchema.safeParse({ themeId: c.req.query("themeId") ?? null });
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }

    const db = getDb(c.env);
    const found = await db
      .select()
      .from(theme)
      .where(and(eq(theme.id, parsed.data.themeId), isNull(theme.deletedAt)))
      .get();
    if (!found) {
      return jsonError(c, 404, "Theme not found");
    }

    if (!(await isMember(c, auth.userId, found.projectId))) {
      return jsonError(c, 404, "Theme not found");
    }

    return c.json({ name: found.name, json: normalizeThemeJson(found.json) }, 200);
  });

  app.put("/api/projects/themes/edit", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonBody(c, UpdateThemeSchema);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const { themeId, name, json } = parsed.data;

    const db = getDb(c.env);
    const existing = await db
      .select()
      .from(theme)
      .where(and(eq(theme.id, themeId), isNull(theme.deletedAt)))
      .get();
    if (!existing) {
      return jsonError(c, 404, "Theme not found");
    }

    const role = await getProjectRole(db, auth.userId, existing.projectId);
    if (role === null || !hasMinimumRole(role, ProjectRole.EDITOR)) {
      return jsonError(c, 403, "You need edit access to update themes");
    }

    const now = new Date();
    const updateTheme = db
      .update(theme)
      .set({
        updatedAt: now,
        ...(name !== undefined ? { name } : {}),
        ...(json !== undefined ? { json } : {}),
      })
      .where(eq(theme.id, themeId));
    const touchProject = db
      .update(project)
      .set({ updatedAt: now })
      .where(eq(project.id, existing.projectId));

    // The snapshot holds the state BEFORE the change, and is throttled per theme.
    const isContentChange = json !== undefined;
    const snapshot =
      isContentChange &&
      shouldCreateSnapshot({
        changeType: "update",
        latestCreatedAt: await latestThemeSnapshotAt(db, themeId),
        now: now.getTime(),
      });

    try {
      if (snapshot) {
        await db.batch([
          themeHistoryInsert(db, {
            themeId,
            userId: auth.userId,
            json: existing.json,
            changeType: "update",
            description: null,
            createdAt: now,
          }),
          updateTheme,
          touchProject,
          themeHistoryPrune(db, themeId),
        ]);
      } else {
        await db.batch([updateTheme, touchProject]);
      }
    } catch (error) {
      logger.error("[themes/edit PUT] Error updating theme:", error);
      return jsonError(c, 500, "Unable to update theme");
    }

    if (isContentChange) {
      scheduleRoomNotify(c, existing.projectId, { kind: "doc-changed", doc: `theme:${themeId}` });
    }

    return c.json({ id: themeId, name: name ?? existing.name }, 200);
  });

  app.delete("/api/projects/themes/edit", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonBody(c, DeleteThemeSchema);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const { themeId } = parsed.data;

    const db = getDb(c.env);
    const existing = await db
      .select({ id: theme.id, projectId: theme.projectId })
      .from(theme)
      .where(and(eq(theme.id, themeId), isNull(theme.deletedAt)))
      .get();
    if (!existing) {
      return jsonError(c, 404, "Theme not found");
    }

    if ((await getProjectRole(db, auth.userId, existing.projectId)) !== ProjectRole.OWNER) {
      return jsonError(c, 403, "Only project owners can delete themes");
    }

    const now = new Date();
    try {
      // Soft delete. A deleted theme must stop being the project's current theme, which is
      // what the SET NULL foreign key did when the row was hard deleted.
      await db.batch([
        db.update(theme).set({ deletedAt: now, updatedAt: now }).where(eq(theme.id, themeId)),
        db
          .update(project)
          .set({ currentThemeId: null })
          .where(and(eq(project.id, existing.projectId), eq(project.currentThemeId, themeId))),
        db.update(project).set({ updatedAt: now }).where(eq(project.id, existing.projectId)),
      ]);
    } catch (error) {
      logger.error("[themes/edit DELETE] Error deleting theme:", error);
      return jsonError(c, 500, "Unable to delete theme");
    }

    scheduleRoomNotify(c, existing.projectId, { kind: "doc-deleted", doc: `theme:${themeId}` });

    return c.body(null, 204);
  });
}
