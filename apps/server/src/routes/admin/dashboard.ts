import { and, asc, count, gte, isNull, gt, sql } from "drizzle-orm";
import type { Hono } from "hono";
import { DAY_MS } from "@shared/constants/durations";
import type { AdminDashboardStats } from "@shared/types";
import { getDb } from "../../db/client";
import { page, project, session, theme, user } from "../../db/schema";
import type { AppEnv } from "../../env";
import { requireAdmin } from "./common";

/** GET /api/admin/dashboard: totals, active sessions and signups per day for 30 days. */
export function registerAdminDashboardRoute(app: Hono<AppEnv>): void {
  app.get("/api/admin/dashboard", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const db = getDb(c.env);
    const now = Date.now();
    const since = new Date(now - 30 * DAY_MS);
    const day = sql<string>`date(${user.createdAt} / 1000, 'unixepoch')`;

    const [[totalUsers], [totalProjects], [totalThemes], [totalPages], [activeSessions], signups] =
      await Promise.all([
        db.select({ value: count() }).from(user).where(isNull(user.deletedAt)),
        db.select({ value: count() }).from(project).where(isNull(project.deletedAt)),
        db.select({ value: count() }).from(theme).where(isNull(theme.deletedAt)),
        db.select({ value: count() }).from(page).where(isNull(page.deletedAt)),
        db
          .select({ value: count() })
          .from(session)
          .where(gt(session.expiresAt, new Date(now))),
        db
          .select({ date: day, count: count() })
          .from(user)
          .where(and(gte(user.createdAt, since), isNull(user.deletedAt)))
          .groupBy(day)
          .orderBy(asc(day)),
      ]);

    const stats: AdminDashboardStats = {
      totalUsers: totalUsers?.value ?? 0,
      totalProjects: totalProjects?.value ?? 0,
      totalThemes: totalThemes?.value ?? 0,
      totalPages: totalPages?.value ?? 0,
      activeSessionsCount: activeSessions?.value ?? 0,
      recentSignups: signups.map((row) => ({ date: row.date, count: Number(row.count) })),
    };

    return c.json(stats, 200);
  });
}
