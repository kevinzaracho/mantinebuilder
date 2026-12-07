import { and, count, desc, eq } from "drizzle-orm";
import type { Hono } from "hono";
import type { AdminErrorLogItem } from "@shared/types";
import { getDb } from "../../db/client";
import { errorLog } from "../../db/schema";
import type { AppEnv } from "../../env";
import { paginate, parsePaging, requireAdmin } from "./common";

/**
 * GET /api/admin/errors?page&pageSize&source&level: paginated error logs.
 * Rows are written (and deduplicated by fingerprint) by POST /api/log/error.
 */
export function registerAdminErrorRoute(app: Hono<AppEnv>): void {
  app.get("/api/admin/errors", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const url = new URL(c.req.url);
    const paging = parsePaging(url);
    const source = url.searchParams.get("source") || undefined;
    const level = url.searchParams.get("level") || undefined;
    const where = and(
      source ? eq(errorLog.source, source) : undefined,
      level ? eq(errorLog.level, level) : undefined,
    );
    const db = getDb(c.env);

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          id: errorLog.id,
          message: errorLog.message,
          stack: errorLog.stack,
          source: errorLog.source,
          level: errorLog.level,
          userAgent: errorLog.userAgent,
          url: errorLog.url,
          fingerprint: errorLog.fingerprint,
          createdAt: errorLog.createdAt,
        })
        .from(errorLog)
        .where(where)
        .orderBy(desc(errorLog.createdAt))
        .limit(paging.pageSize)
        .offset(paging.offset),
      db.select({ value: count() }).from(errorLog).where(where),
    ]);

    const items: AdminErrorLogItem[] = rows.map((row) => ({
      id: row.id,
      message: row.message,
      stack: row.stack,
      source: row.source,
      level: row.level,
      userAgent: row.userAgent,
      url: row.url,
      fingerprint: row.fingerprint,
      createdAt: row.createdAt.toISOString(),
    }));

    return c.json(paginate(items, totalRow?.value ?? 0, paging), 200);
  });
}
