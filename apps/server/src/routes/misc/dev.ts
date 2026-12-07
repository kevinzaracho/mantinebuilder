import { desc, eq } from "drizzle-orm";
import type { Hono } from "hono";
import { getDb } from "../../db/client";
import { devEmail } from "../../db/schema";
import { type AppEnv, isProduction } from "../../env";

/**
 * Development-only routes. Not registered in production: every request answers 404.
 * Used by the integration tests and local manual testing to read captured emails.
 */
export function registerDevRoutes(app: Hono<AppEnv>): void {
  app.get("/api/dev/emails", async (c) => {
    if (isProduction(c.env)) {
      return c.text("Not Found", 404);
    }

    const to = c.req.query("to");
    const db = getDb(c.env);
    const rows = await db
      .select()
      .from(devEmail)
      .where(to ? eq(devEmail.to, to) : undefined)
      .orderBy(desc(devEmail.createdAt))
      .limit(50);

    return c.json(
      rows.map((row) => ({
        id: row.id,
        to: row.to,
        subject: row.subject,
        text: row.text,
        html: row.html,
        createdAt: row.createdAt.toISOString(),
      })),
      200,
    );
  });
}
