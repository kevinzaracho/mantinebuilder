import type { Hono } from "hono";
import { z } from "zod";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { experienceReview } from "../../db/schema";
import type { AppEnv } from "../../env";
import { logger } from "../../lib/logger";
import { readJsonBody } from "../../lib/http";

const reviewSchema = z.object({
  rating: z.enum(["gold", "happy", "meh", "sad"]),
  comment: z.string().max(1000).optional(),
  userId: z.string().optional(),
  sessionId: z.string().optional(),
});

/**
 * POST /api/review. Experience ratings sent after logout, so no authentication is required.
 */
export function registerReviewRoute(app: Hono<AppEnv>): void {
  app.post("/api/review", async (c) => {
    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid JSON" }, 400);
    }

    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: true, message: "Invalid request", details: z.flattenError(parsed.error) },
        400,
      );
    }

    const data = parsed.data;
    try {
      await getDb(c.env)
        .insert(experienceReview)
        .values({
          id: createId(),
          rating: data.rating,
          comment: data.comment ?? null,
          userId: data.userId ?? null,
          sessionId: data.sessionId ?? null,
          userAgent: c.req.header("user-agent") ?? null,
        });
    } catch (error) {
      logger.error("[review] Failed to save experience review:", error);
      return c.json({ error: true, message: "Failed to save review" }, 500);
    }

    logger.info(`[review] Received experience review: ${data.rating}`);
    return c.json({ success: true }, 200);
  });
}
