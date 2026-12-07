import { count, desc } from "drizzle-orm";
import type { Hono } from "hono";
import type { AdminReviewItem } from "@shared/types";
import { getDb } from "../../db/client";
import { experienceReview } from "../../db/schema";
import type { AppEnv } from "../../env";
import { paginate, parsePaging, requireAdmin } from "./common";

/** GET /api/admin/reviews?page&pageSize: experience reviews, newest first. */
export function registerAdminReviewRoute(app: Hono<AppEnv>): void {
  app.get("/api/admin/reviews", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const paging = parsePaging(new URL(c.req.url));
    const db = getDb(c.env);

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          id: experienceReview.id,
          rating: experienceReview.rating,
          comment: experienceReview.comment,
          userId: experienceReview.userId,
          userAgent: experienceReview.userAgent,
          createdAt: experienceReview.createdAt,
        })
        .from(experienceReview)
        .orderBy(desc(experienceReview.createdAt))
        .limit(paging.pageSize)
        .offset(paging.offset),
      db.select({ value: count() }).from(experienceReview),
    ]);

    const items: AdminReviewItem[] = rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      userId: row.userId,
      userAgent: row.userAgent,
      createdAt: row.createdAt.toISOString(),
    }));

    return c.json(paginate(items, totalRow?.value ?? 0, paging), 200);
  });
}
