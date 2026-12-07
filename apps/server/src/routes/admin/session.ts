import { eq } from "drizzle-orm";
import type { Hono } from "hono";
import { z } from "zod";
import { SESSION_DURATION_MS, getExpirationDate } from "@shared/constants/durations";
import { PASSWORD_RESET_REQUIRED } from "@shared/auth/protocol";
import { AdminLoginSchema } from "@shared/schemas/admin";
import type { AdminSessionUser } from "@shared/types";
import { getDb, type Db } from "../../db/client";
import { createId } from "../../db/ids";
import { adminSession, adminUser } from "../../db/schema";
import type { AppEnv, AppContext } from "../../env";
import { getAdminAuth } from "../../lib/admin-sessions";
import { clearAdminSessionCookie, setAdminSessionCookie } from "../../lib/cookies";
import { randomToken, sha256Base64Url } from "../../lib/crypto";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { enforceRateLimit } from "../../lib/rate-limit";
import { LEGACY_PASSWORD_ALGO, verifyPasswordKey } from "../../lib/passwords";
import { requireAdmin } from "./common";

/** Creates an AdminSession row and returns the raw token for the cookie (hash stored only). */
export async function issueAdminSession(
  db: Db,
  adminUserId: string,
  userAgent: string | null,
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomToken(32);
  const expiresAt = getExpirationDate(SESSION_DURATION_MS);
  await db.insert(adminSession).values({
    id: createId(),
    tokenHash: await sha256Base64Url(token),
    adminUserId,
    userAgent,
    expiresAt,
  });
  return { token, expiresAt };
}

/** Admin prelogin, admin sign-in, session check, admin profile and logout. */
export function registerAdminSessionRoutes(app: Hono<AppEnv>): void {
  app.post("/api/admin/auth/sign-in", async (c) => {
    const limited = await enforceRateLimit(c, "authStrict");
    if (limited) {
      return limited;
    }

    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid request body" }, 400);
    }
    const parsed = parseWith(AdminLoginSchema, body);
    if (!parsed.success) {
      return c.json(z.treeifyError(parsed.error), 400);
    }
    const data = parsed.data;
    const db = getDb(c.env);

    const admin = await db.select().from(adminUser).where(eq(adminUser.email, data.email)).get();
    if (!admin) {
      return c.json({ error: true, message: "Invalid credentials" }, 401);
    }

    if (!admin.emailVerified) {
      return c.json(
        {
          error: true,
          code: "EMAIL_NOT_VERIFIED",
          message: "Please verify your email before signing in",
        },
        403,
      );
    }

    if (admin.passwordAlgo === LEGACY_PASSWORD_ALGO) {
      return c.json(
        {
          error: true,
          code: PASSWORD_RESET_REQUIRED,
          message: "Your password must be reset. Use the forgot password flow.",
        },
        409,
      );
    }

    const passwordValid = await verifyPasswordKey(
      data.passwordKey,
      admin.passwordHash,
      c.env.PASSWORD_PEPPER,
    );
    if (!passwordValid) {
      return c.json({ error: true, message: "Invalid credentials" }, 401);
    }

    const session = await issueAdminSession(db, admin.id, c.req.header("user-agent") || null);
    setAdminSessionCookie(c, session.token, session.expiresAt);
    return c.json({ success: true }, 200);
  });

  app.get("/api/admin/auth/check", async (c) => {
    const auth = await getAdminAuth(c);
    if (!auth.authenticated) {
      return c.json({ error: true, message: "Unauthorized" }, 401);
    }
    return c.json({ authenticated: true }, 200);
  });

  app.get("/api/admin/auth/session", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const admin = await getDb(c.env)
      .select({ email: adminUser.email, username: adminUser.username })
      .from(adminUser)
      .where(eq(adminUser.id, access.adminUserId))
      .get();
    if (!admin) {
      return c.json({ error: true, message: "Admin not found" }, 404);
    }

    const response: AdminSessionUser = { email: admin.email, username: admin.username };
    return c.json(response, 200);
  });

  app.post("/api/admin/auth/logout", async (c) => {
    await deleteCurrentAdminSession(c);
    clearAdminSessionCookie(c);
    return c.json({ success: true }, 200);
  });
}

async function deleteCurrentAdminSession(c: AppContext): Promise<void> {
  const auth = await getAdminAuth(c);
  if (!auth.authenticated) {
    return;
  }
  try {
    await getDb(c.env)
      .delete(adminSession)
      .where(eq(adminSession.tokenHash, auth.sessionTokenHash));
  } catch (error) {
    logger.error("[admin-logout] Error deleting session:", error);
  }
}
