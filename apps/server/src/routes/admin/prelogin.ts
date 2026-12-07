import { eq } from "drizzle-orm";
import type { Hono } from "hono";
import { z } from "zod";
import { AdminPreloginSchema } from "@shared/schemas/admin";
import { getDb } from "../../db/client";
import { adminUser } from "../../db/schema";
import type { AppEnv } from "../../env";
import { parseWith, readJsonBody } from "../../lib/http";
import { preloginParams } from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";

/**
 * POST /api/admin/auth/prelogin `{ email }`. Returns the KDF parameters the browser needs to
 * derive the admin password key. Unknown emails get a fake salt with the same shape.
 */
export function registerAdminPreloginRoute(app: Hono<AppEnv>): void {
  app.post("/api/admin/auth/prelogin", async (c) => {
    const limited = await enforceRateLimit(c, "authStandard");
    if (limited) {
      return limited;
    }

    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid request body" }, 400);
    }
    const parsed = parseWith(AdminPreloginSchema, body);
    if (!parsed.success) {
      return c.json(z.treeifyError(parsed.error), 400);
    }
    const { email } = parsed.data;

    const account = await getDb(c.env)
      .select({
        passwordAlgo: adminUser.passwordAlgo,
        passwordSalt: adminUser.passwordSalt,
        passwordIterations: adminUser.passwordIterations,
      })
      .from(adminUser)
      .where(eq(adminUser.email, email))
      .get();

    const params = await preloginParams(account, email, c.env.PASSWORD_PEPPER);
    return c.json(params, 200);
  });
}
