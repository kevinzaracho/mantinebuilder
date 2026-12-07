import { and, desc, eq, isNull, lt, or, sql } from "drizzle-orm";
import type { Hono } from "hono";
import { migrateSavedNodesJson } from "@shared/migrations";
import { GetPreviewSchema, ListMyPreviewsSchema, ListPreviewsByPageSchema } from "@shared/schemas";
import { getDb } from "../../db/client";
import { page, pagePreview } from "../../db/schema";
import type { AppEnv } from "../../env";
import { getProjectRole } from "../../lib/access";
import { parseWith } from "../../lib/http";
import { logger } from "../../lib/logger";
import { getAuth } from "../../lib/sessions";
import { failure, invalidRequest, unauthorized } from "./shared";

/**
 * GET /api/preview/get?previewId= (public, no session needed). Private previews answer 403,
 * expired ones 410. A successful read increments `viewCount` after the response is computed,
 * so the body carries the count before this view. The increment runs through waitUntil when a
 * Workers ExecutionContext is available.
 */
export function registerPreviewGetRoute(app: Hono<AppEnv>): void {
  app.get("/api/preview/get", async (c) => {
    const parsed = parseWith(GetPreviewSchema, { previewId: c.req.query("previewId") ?? null });
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { previewId } = parsed.data;

    const db = getDb(c.env);
    const row = await db.select().from(pagePreview).where(eq(pagePreview.id, previewId)).get();
    if (!row) {
      return failure(c, 404, "Preview not found");
    }

    if (!row.isPublic) {
      return failure(c, 403, "This preview is private");
    }

    if (row.expiresAt && row.expiresAt.getTime() < Date.now()) {
      return failure(c, 410, "This preview has expired");
    }

    const increment = db
      .update(pagePreview)
      .set({ viewCount: sql`${pagePreview.viewCount} + 1` })
      .where(eq(pagePreview.id, previewId))
      .then(
        () => undefined,
        (error: unknown) => logger.error("[preview/get] Error incrementing view count:", error),
      );
    try {
      c.executionCtx.waitUntil(increment);
    } catch {
      await increment;
    }

    return c.json(
      {
        id: row.id,
        nodesJson: migrateSavedNodesJson(row.nodesJson),
        settings: row.settings,
        themeJson: row.themeJson,
        pageName: row.pageName,
        sourcePageId: row.sourcePageId,
        sourceProjectId: row.sourceProjectId,
        createdById: row.createdById,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt?.toISOString() ?? null,
        isPublic: row.isPublic,
        viewCount: row.viewCount,
      },
      200,
    );
  });
}

const LIST_COLUMNS = {
  id: pagePreview.id,
  pageName: pagePreview.pageName,
  sourcePageId: pagePreview.sourcePageId,
  createdAt: pagePreview.createdAt,
  expiresAt: pagePreview.expiresAt,
  isPublic: pagePreview.isPublic,
  viewCount: pagePreview.viewCount,
};

/**
 * GET /api/preview/list. Two modes:
 * - `?mine=true&limit=&cursor=`: previews created by the caller, newest first, cursor-paginated.
 * - `?pageId=`: previews of a page, for project members.
 */
export function registerPreviewListRoute(app: Hono<AppEnv>): void {
  app.get("/api/preview/list", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const db = getDb(c.env);

    if (c.req.query("mine") === "true") {
      const limitParam = c.req.query("limit");
      const parsed = parseWith(ListMyPreviewsSchema, {
        limit: limitParam ? parseInt(limitParam, 10) : 20,
        cursor: c.req.query("cursor") ?? undefined,
      });
      if (!parsed.success) {
        return invalidRequest(c, parsed.error);
      }
      const { limit, cursor } = parsed.data;

      let cursorCondition;
      if (cursor) {
        const anchor = await db
          .select({ id: pagePreview.id, createdAt: pagePreview.createdAt })
          .from(pagePreview)
          .where(eq(pagePreview.id, cursor))
          .get();
        if (!anchor) {
          return c.json({ items: [], nextCursor: null }, 200);
        }
        cursorCondition = or(
          lt(pagePreview.createdAt, anchor.createdAt),
          and(eq(pagePreview.createdAt, anchor.createdAt), lt(pagePreview.id, anchor.id)),
        );
      }

      const rows = await db
        .select(LIST_COLUMNS)
        .from(pagePreview)
        .where(and(eq(pagePreview.createdById, auth.userId), cursorCondition))
        .orderBy(desc(pagePreview.createdAt), desc(pagePreview.id))
        .limit(limit + 1);

      const hasMore = rows.length > limit;
      const items = hasMore ? rows.slice(0, limit) : rows;
      const last = items[items.length - 1];

      return c.json(
        {
          items: items.map(serializeListItem),
          nextCursor: hasMore && last ? last.id : null,
        },
        200,
      );
    }

    const parsed = parseWith(ListPreviewsByPageSchema, {
      pageId: c.req.query("pageId") ?? null,
    });
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { pageId } = parsed.data;

    const target = await db
      .select({ projectId: page.projectId })
      .from(page)
      .where(and(eq(page.id, pageId), isNull(page.deletedAt)))
      .get();
    if (!target) {
      return failure(c, 404, "Page not found");
    }

    const role = await getProjectRole(db, auth.userId, target.projectId);
    if (!role) {
      return failure(c, 403, "Access denied");
    }

    const rows = await db
      .select(LIST_COLUMNS)
      .from(pagePreview)
      .where(eq(pagePreview.sourcePageId, pageId))
      .orderBy(desc(pagePreview.createdAt));

    return c.json({ items: rows.map(serializeListItem) }, 200);
  });
}

interface ListRow {
  id: string;
  pageName: string;
  sourcePageId: string | null;
  createdAt: Date;
  expiresAt: Date | null;
  isPublic: boolean;
  viewCount: number;
}

function serializeListItem(row: ListRow) {
  return {
    id: row.id,
    pageName: row.pageName,
    sourcePageId: row.sourcePageId,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    isPublic: row.isPublic,
    viewCount: row.viewCount,
  };
}
