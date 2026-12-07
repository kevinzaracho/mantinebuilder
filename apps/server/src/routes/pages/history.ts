import { and, desc, eq, isNull, lt, or } from "drizzle-orm";
import type { Hono } from "hono";
import { migrateSavedNodesJson } from "@shared/migrations";
import { GetPageHistorySchema, RestorePageHistorySchema } from "@shared/schemas";
import { canEdit } from "@shared/roles";
import { getDb } from "../../db/client";
import { page, pageHistory, project, user } from "../../db/schema";
import type { AppEnv } from "../../env";
import { getProjectRole } from "../../lib/access";
import { avatarPublicUrl } from "../../lib/avatars";
import { parseWith, readJsonBody } from "../../lib/http";
import { scheduleRoomNotify } from "../../lib/room-notify";
import { getAuth } from "../../lib/sessions";
import {
  capPageHistory,
  failure,
  insertPageSnapshot,
  invalidRequest,
  unauthorized,
} from "./shared";

/**
 * GET /api/pages/history?pageId=&limit=&cursor=. Newest first, cursor-paginated. Any project
 * member can read it; non-members get 404 "Page not found", as the Node server did.
 */
export function registerPageHistoryListRoute(app: Hono<AppEnv>): void {
  app.get("/api/pages/history", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const limitParam = c.req.query("limit");
    const cursorParam = c.req.query("cursor") || undefined;
    const parsed = parseWith(GetPageHistorySchema, {
      pageId: c.req.query("pageId") ?? null,
      limit: limitParam ? parseInt(limitParam, 10) : undefined,
      cursor: cursorParam,
    });
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { pageId, limit, cursor } = parsed.data;

    const db = getDb(c.env);
    const target = await db
      .select({ id: page.id, projectId: page.projectId })
      .from(page)
      .where(and(eq(page.id, pageId), isNull(page.deletedAt)))
      .get();
    if (!target) {
      return failure(c, 404, "Page not found");
    }

    const role = await getProjectRole(db, auth.userId, target.projectId);
    if (!role) {
      return failure(c, 404, "Page not found");
    }

    let cursorCondition;
    if (cursor) {
      const anchor = await db
        .select({ id: pageHistory.id, createdAt: pageHistory.createdAt })
        .from(pageHistory)
        .where(and(eq(pageHistory.id, cursor), eq(pageHistory.pageId, pageId)))
        .get();
      if (!anchor) {
        return c.json({ history: [], hasMore: false }, 200);
      }
      cursorCondition = or(
        lt(pageHistory.createdAt, anchor.createdAt),
        and(eq(pageHistory.createdAt, anchor.createdAt), lt(pageHistory.id, anchor.id)),
      );
    }

    const rows = await db
      .select({
        id: pageHistory.id,
        pageId: pageHistory.pageId,
        userId: pageHistory.userId,
        nodesJson: pageHistory.nodesJson,
        settings: pageHistory.settings,
        changeType: pageHistory.changeType,
        description: pageHistory.description,
        createdAt: pageHistory.createdAt,
        userRowId: user.id,
        username: user.username,
        avatarFilename: user.avatarFilename,
      })
      .from(pageHistory)
      .leftJoin(user, eq(user.id, pageHistory.userId))
      .where(and(eq(pageHistory.pageId, pageId), cursorCondition))
      .orderBy(desc(pageHistory.createdAt), desc(pageHistory.id))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const entries = hasMore ? rows.slice(0, limit) : rows;
    const last = entries[entries.length - 1];

    const history = entries.map((entry) => ({
      id: entry.id,
      pageId: entry.pageId,
      userId: entry.userId,
      nodesJson: migrateSavedNodesJson(entry.nodesJson),
      settings: entry.settings,
      changeType: entry.changeType,
      description: entry.description,
      createdAt: entry.createdAt.toISOString(),
      user:
        entry.userRowId !== null
          ? {
              id: entry.userRowId,
              username: entry.username,
              avatarFilename: entry.avatarFilename,
              avatarUrl: avatarPublicUrl(c.env, entry.avatarFilename),
            }
          : null,
    }));

    return c.json(
      {
        history,
        ...(hasMore && last ? { nextCursor: last.id } : {}),
        hasMore,
      },
      200,
    );
  });
}

/**
 * POST /api/pages/history/restore. Editors and owners. Saves the current state as an
 * "update" entry, applies the chosen entry, and records a "restore" entry. Always snapshots
 * (no throttling), then caps the history at 200 entries.
 */
export function registerPageRestoreRoute(app: Hono<AppEnv>): void {
  app.post("/api/pages/history/restore", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const parsed = parseWith(RestorePageHistorySchema, await readJsonBody(c));
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { pageId, historyId } = parsed.data;

    const db = getDb(c.env);
    const target = await db
      .select({
        id: page.id,
        projectId: page.projectId,
        nodesJson: page.nodesJson,
        settings: page.settings,
      })
      .from(page)
      .where(and(eq(page.id, pageId), isNull(page.deletedAt)))
      .get();
    if (!target) {
      return failure(c, 404, "Page not found");
    }

    const role = await getProjectRole(db, auth.userId, target.projectId);
    if (!role || !canEdit(role)) {
      return failure(c, 403, "Cannot edit this page");
    }

    const entry = await db
      .select({
        id: pageHistory.id,
        nodesJson: pageHistory.nodesJson,
        settings: pageHistory.settings,
        createdAt: pageHistory.createdAt,
      })
      .from(pageHistory)
      .where(and(eq(pageHistory.id, historyId), eq(pageHistory.pageId, pageId)))
      .get();
    if (!entry) {
      return failure(c, 404, "History entry not found");
    }

    const now = new Date();
    await db.batch([
      insertPageSnapshot(db, {
        pageId,
        userId: auth.userId,
        nodesJson: target.nodesJson,
        settings: target.settings ?? {},
        changeType: "update",
        description: "State before restore",
      }),
      db
        .update(page)
        .set({
          nodesJson: entry.nodesJson,
          settings: entry.settings ?? {},
          updatedAt: now,
        })
        .where(eq(page.id, pageId)),
      insertPageSnapshot(db, {
        pageId,
        userId: auth.userId,
        nodesJson: entry.nodesJson,
        settings: entry.settings ?? {},
        changeType: "restore",
        description: `Restored from ${entry.createdAt.toISOString()}`,
      }),
      capPageHistory(db, pageId),
      db.update(project).set({ updatedAt: now }).where(eq(project.id, target.projectId)),
    ]);

    scheduleRoomNotify(c, target.projectId, { kind: "doc-changed", doc: `page:${pageId}` });

    return c.json(
      {
        success: true,
        pageId,
        restoredFromId: historyId,
        updatedAt: now.toISOString(),
      },
      200,
    );
  });
}
