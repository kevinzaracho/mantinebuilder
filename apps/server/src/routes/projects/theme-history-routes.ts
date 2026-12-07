import { type SQL, and, desc, eq, isNull, lt, or } from "drizzle-orm";
import type { Hono } from "hono";
import { ProjectRole, hasMinimumRole } from "@shared/roles";
import { GetThemeHistorySchema, RestoreThemeHistorySchema } from "@shared/schemas/history";
import { GetCurrentThemeSchema, SetCurrentThemeSchema } from "@shared/schemas/themes";
import { getDb } from "../../db/client";
import { project, theme, themeHistory, user } from "../../db/schema";
import type { AppEnv } from "../../env";
import { checkProjectAccess, getProjectRole } from "../../lib/access";
import { avatarPublicUrl } from "../../lib/avatars";
import { logger } from "../../lib/logger";
import { scheduleRoomNotify } from "../../lib/room-notify";
import { authenticate, isMember, jsonError, parseJsonBody } from "./guards";
import { normalizeThemeJson, themeHistoryInsert, themeHistoryPrune } from "./theme-shared";

/**
 * Current theme (GET/POST /api/projects/themes/current), theme history
 * (GET /api/projects/themes/history) and restore (POST /api/projects/themes/history/restore).
 */
export function registerThemeHistoryRoutes(app: Hono<AppEnv>): void {
  app.get("/api/projects/themes/current", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = GetCurrentThemeSchema.safeParse({ projectId: c.req.query("projectId") ?? null });
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const projectId = parsed.data.projectId;

    if (!(await isMember(c, auth.userId, projectId))) {
      return jsonError(c, 404, "Project not found");
    }

    const db = getDb(c.env);
    const found = await db
      .select({ currentThemeId: project.currentThemeId })
      .from(project)
      .where(and(eq(project.id, projectId), isNull(project.deletedAt)))
      .get();
    if (!found) {
      return jsonError(c, 404, "Project not found");
    }

    const current = found.currentThemeId
      ? await db
          .select({ id: theme.id, name: theme.name, json: theme.json })
          .from(theme)
          .where(and(eq(theme.id, found.currentThemeId), isNull(theme.deletedAt)))
          .get()
      : undefined;

    return c.json(
      current
        ? { themeId: current.id, name: current.name, json: normalizeThemeJson(current.json) }
        : null,
      200,
    );
  });

  app.post("/api/projects/themes/current", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonBody(c, SetCurrentThemeSchema);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const { projectId, themeId } = parsed.data;

    const db = getDb(c.env);
    const access = await checkProjectAccess(db, auth.userId, projectId, ProjectRole.EDITOR);
    if (!access.allowed) {
      return jsonError(c, 403, "You don't have permission to change the current theme");
    }

    if (themeId !== null) {
      const found = await db
        .select({ id: theme.id })
        .from(theme)
        .where(and(eq(theme.id, themeId), eq(theme.projectId, projectId), isNull(theme.deletedAt)))
        .get();
      if (!found) {
        return jsonError(c, 404, "Theme not found in this project");
      }
    }

    try {
      await db.update(project).set({ currentThemeId: themeId }).where(eq(project.id, projectId));
    } catch (error) {
      logger.error("[themes/current POST] Error updating project:", error);
      return jsonError(c, 500, "Unable to update current theme");
    }

    return c.json({ success: true }, 200);
  });

  app.get("/api/projects/themes/history", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const rawLimit = c.req.query("limit");
    const rawCursor = c.req.query("cursor");
    const parsed = GetThemeHistorySchema.safeParse({
      themeId: c.req.query("themeId") ?? null,
      limit: rawLimit ? parseInt(rawLimit) : undefined,
      cursor: rawCursor || undefined,
    });
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const { themeId, limit, cursor } = parsed.data;

    const db = getDb(c.env);
    const found = await db
      .select({ projectId: theme.projectId })
      .from(theme)
      .where(and(eq(theme.id, themeId), isNull(theme.deletedAt)))
      .get();
    if (!found) {
      return jsonError(c, 404, "Theme not found");
    }

    if (!(await isMember(c, auth.userId, found.projectId))) {
      return jsonError(c, 404, "Theme not found");
    }

    // Keyset pagination on (createdAt, id) newest first, equivalent to Prisma's cursor + skip 1.
    let cursorFilter: SQL | undefined;
    if (cursor) {
      const anchor = await db
        .select({ id: themeHistory.id, createdAt: themeHistory.createdAt })
        .from(themeHistory)
        .where(and(eq(themeHistory.id, cursor), eq(themeHistory.themeId, themeId)))
        .get();
      if (!anchor) {
        return c.json({ history: [], nextCursor: undefined, hasMore: false }, 200);
      }
      cursorFilter = or(
        lt(themeHistory.createdAt, anchor.createdAt),
        and(eq(themeHistory.createdAt, anchor.createdAt), lt(themeHistory.id, anchor.id)),
      );
    }

    const rows = await db
      .select({
        id: themeHistory.id,
        themeId: themeHistory.themeId,
        userId: themeHistory.userId,
        json: themeHistory.json,
        changeType: themeHistory.changeType,
        description: themeHistory.description,
        createdAt: themeHistory.createdAt,
        userRowId: user.id,
        username: user.username,
        avatarFilename: user.avatarFilename,
      })
      .from(themeHistory)
      .leftJoin(user, eq(user.id, themeHistory.userId))
      .where(and(eq(themeHistory.themeId, themeId), cursorFilter))
      .orderBy(desc(themeHistory.createdAt), desc(themeHistory.id))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? page[page.length - 1]?.id : undefined;

    const history = page.map((row) => ({
      id: row.id,
      themeId: row.themeId,
      userId: row.userId,
      json: row.json,
      changeType: row.changeType,
      description: row.description,
      createdAt: row.createdAt.toISOString(),
      user:
        row.userRowId && row.username !== null
          ? {
              id: row.userRowId,
              username: row.username,
              avatarFilename: row.avatarFilename,
              avatarUrl: avatarPublicUrl(c.env, row.avatarFilename),
            }
          : null,
    }));

    return c.json({ history, nextCursor, hasMore }, 200);
  });

  app.post("/api/projects/themes/history/restore", async (c) => {
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonBody(c, RestoreThemeHistorySchema);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid request data", details: parsed.error }, 400);
    }
    const { themeId, historyId } = parsed.data;

    const db = getDb(c.env);
    const existing = await db
      .select()
      .from(theme)
      .where(and(eq(theme.id, themeId), isNull(theme.deletedAt)))
      .get();
    if (!existing) {
      return jsonError(c, 404, "Theme not found");
    }

    // Restoring is an edit of the theme, so editors may do it as they may edit.
    const role = await getProjectRole(db, auth.userId, existing.projectId);
    if (role === null || !hasMinimumRole(role, ProjectRole.EDITOR)) {
      return jsonError(c, 403, "You need edit access to restore themes");
    }

    const entry = await db
      .select({ json: themeHistory.json, createdAt: themeHistory.createdAt })
      .from(themeHistory)
      .where(and(eq(themeHistory.id, historyId), eq(themeHistory.themeId, themeId)))
      .get();
    if (!entry) {
      return jsonError(c, 404, "History entry not found");
    }

    // A restore always records: the state before it, the restore itself, and the new state.
    const now = new Date();
    try {
      await db.batch([
        themeHistoryInsert(db, {
          themeId,
          userId: auth.userId,
          json: existing.json,
          changeType: "update",
          description: "State before restore",
          createdAt: now,
        }),
        db.update(theme).set({ json: entry.json, updatedAt: now }).where(eq(theme.id, themeId)),
        themeHistoryInsert(db, {
          themeId,
          userId: auth.userId,
          json: entry.json,
          changeType: "restore",
          description: `Restored from ${entry.createdAt.toISOString()}`,
          // 1 ms later so the restore sorts after the backup it follows.
          createdAt: new Date(now.getTime() + 1),
        }),
        db.update(project).set({ updatedAt: now }).where(eq(project.id, existing.projectId)),
        themeHistoryPrune(db, themeId),
      ]);
    } catch (error) {
      logger.error("[themes/history/restore POST] Transaction error:", error);
      return jsonError(c, 500, "Unable to restore");
    }

    scheduleRoomNotify(c, existing.projectId, { kind: "doc-changed", doc: `theme:${themeId}` });

    return c.json(
      { success: true, themeId, restoredFromId: historyId, updatedAt: now.toISOString() },
      200,
    );
  });
}
