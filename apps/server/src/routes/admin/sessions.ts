import { count, desc, eq, gt } from "drizzle-orm";
import type { Hono } from "hono";
import type { AdminSessionListItem } from "@shared/types";
import { getDb } from "../../db/client";
import { session, user } from "../../db/schema";
import type { AppEnv } from "../../env";
import { paginate, parsePaging, requireAdmin } from "./common";

/** GET /api/admin/sessions: active user sessions (admin sessions are not listed). */
export function registerAdminSessionListRoute(app: Hono<AppEnv>): void {
  app.get("/api/admin/sessions", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const paging = parsePaging(new URL(c.req.url));
    const db = getDb(c.env);
    const where = gt(session.expiresAt, new Date());

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          id: session.id,
          username: user.username,
          email: user.email,
          userAgent: session.userAgent,
          createdAt: session.createdAt,
          expiresAt: session.expiresAt,
        })
        .from(session)
        .innerJoin(user, eq(user.id, session.userId))
        .where(where)
        .orderBy(desc(session.createdAt))
        .limit(paging.pageSize)
        .offset(paging.offset),
      db.select({ value: count() }).from(session).where(where),
    ]);

    const items: AdminSessionListItem[] = rows.map((row) => ({
      id: row.id,
      username: row.username,
      email: row.email,
      userAgent: row.userAgent,
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
    }));

    return c.json(paginate(items, totalRow?.value ?? 0, paging), 200);
  });
}
