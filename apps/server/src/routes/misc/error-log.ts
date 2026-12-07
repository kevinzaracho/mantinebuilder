import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Hono } from "hono";
import { z } from "zod";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { errorLog } from "../../db/schema";
import type { AppEnv } from "../../env";
import { getAuth } from "../../lib/sessions";
import { logger } from "../../lib/logger";
import { readJsonBody } from "../../lib/http";
import { DAY_MS } from "@shared/constants/durations";

/** Errors with the same fingerprint seen within this window are counted, not stored again. */
export const ERROR_DEDUPE_WINDOW_MS = DAY_MS;

const errorLogSchema = z.object({
  message: z.string().min(1).max(5000),
  stack: z.string().max(10000).optional(),
  source: z.enum(["client", "auth", "landing", "preview"]),
  level: z.enum(["error", "warn", "info"]).optional(),
  context: z.record(z.string(), z.unknown()).optional(),
  url: z.string().max(2000).optional(),
  fingerprint: z.string().max(100).optional(),
});

/**
 * POST /api/log/error. Frontends send errors here. Authentication is optional.
 *
 * Deduplication: when a fingerprint was seen in the last 24 hours, the existing row's
 * `count` and `lastSeenAt` are updated instead of inserting another row.
 *
 * The session column stores the SHA-256 of the session token, never the token itself.
 */
export function registerErrorLogRoute(app: Hono<AppEnv>): void {
  app.post("/api/log/error", async (c) => {
    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid JSON" }, 400);
    }

    const parsed = errorLogSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: true, message: "Invalid request", details: z.flattenError(parsed.error) },
        400,
      );
    }

    const data = parsed.data;
    const level = data.level ?? "error";
    const db = getDb(c.env);
    const now = Date.now();
    const auth = await getAuth(c);
    const userAgent = c.req.header("user-agent") ?? null;

    try {
      if (data.fingerprint) {
        const existing = await db
          .select({ id: errorLog.id })
          .from(errorLog)
          .where(
            and(
              eq(errorLog.fingerprint, data.fingerprint),
              gte(errorLog.lastSeenAt, new Date(now - ERROR_DEDUPE_WINDOW_MS)),
            ),
          )
          .orderBy(desc(errorLog.lastSeenAt))
          .limit(1)
          .get();

        if (existing) {
          await db
            .update(errorLog)
            .set({ count: sql`${errorLog.count} + 1`, lastSeenAt: new Date(now) })
            .where(eq(errorLog.id, existing.id));
          logSummary(level, data.source, data.message, data.context);
          return c.json({ received: true }, 200);
        }
      }

      await db.insert(errorLog).values({
        id: createId(),
        message: data.message,
        source: data.source,
        level,
        stack: data.stack ?? null,
        context: data.context ?? null,
        url: data.url ?? null,
        fingerprint: data.fingerprint ?? null,
        userId: auth.authenticated ? auth.userId : null,
        sessionId: auth.authenticated ? auth.sessionTokenHash : null,
        userAgent,
        lastSeenAt: new Date(now),
      });
    } catch (error) {
      // Error logging must never break the app: report server-side and still answer 200.
      logger.error("[log/error] Failed to save error log:", error);
      return c.json({ received: true }, 200);
    }

    logSummary(level, data.source, data.message, data.context);
    return c.json({ received: true }, 200);
  });
}

function logSummary(
  level: "error" | "warn" | "info",
  source: string,
  message: string,
  context: Record<string, unknown> | undefined,
): void {
  const prefix = `[${source}/${level}]`;
  if (level === "error") {
    logger.error(prefix, message, context ?? "");
  } else if (level === "warn") {
    logger.warn(prefix, message, context ?? "");
  } else {
    logger.info(prefix, message, context ?? "");
  }
}
