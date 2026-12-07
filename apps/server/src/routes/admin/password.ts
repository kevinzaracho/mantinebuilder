import { and, eq, inArray } from "drizzle-orm";
import type { Hono } from "hono";
import { z } from "zod";
import { RECOVERY_CODE_EXPIRY_MS } from "@shared/constants/durations";
import {
  AdminChangePasswordSchema,
  AdminForgotPasswordSchema,
  AdminResetPasswordSchema,
} from "@shared/schemas/admin";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { adminRecoveryCode, adminSession, adminUser } from "../../db/schema";
import type { AppEnv } from "../../env";
import { randomDigits } from "../../lib/crypto";
import { sendEmail } from "../../lib/email";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { PASSWORD_ALGO, hashPasswordKey, verifyPasswordKey } from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";
import { requireAdmin } from "./common";

const FORGOT_PASSWORD_MESSAGE =
  "If an admin account with this email exists, a recovery code has been sent.";

/** Admin forgot/reset password (email code) and change password (current key required). */
export function registerAdminPasswordRoutes(app: Hono<AppEnv>): void {
  app.post("/api/admin/auth/forgot-password", async (c) => {
    const limited = await enforceRateLimit(c, "passwordRecovery");
    if (limited) {
      return limited;
    }

    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid request body" }, 400);
    }
    const parsed = parseWith(AdminForgotPasswordSchema, body);
    if (!parsed.success) {
      return c.json(z.treeifyError(parsed.error), 400);
    }
    const { email } = parsed.data;
    const db = getDb(c.env);

    // The response is identical whether or not the admin exists (no enumeration).
    const successResponse = () => c.json({ success: true, message: FORGOT_PASSWORD_MESSAGE }, 200);

    const admin = await db
      .select({ id: adminUser.id, emailVerified: adminUser.emailVerified })
      .from(adminUser)
      .where(eq(adminUser.email, email))
      .get();
    if (!admin || !admin.emailVerified) {
      return successResponse();
    }

    await db.delete(adminRecoveryCode).where(eq(adminRecoveryCode.email, email));

    const code = randomDigits(6);
    try {
      await db.insert(adminRecoveryCode).values({
        id: createId(),
        email,
        code,
        expiresAt: new Date(Date.now() + RECOVERY_CODE_EXPIRY_MS),
      });
    } catch (error) {
      logger.error("[admin-forgot-password] Error creating recovery code:", error);
      return successResponse();
    }

    try {
      await sendEmail(c.env, db, {
        to: email,
        subject: "Mantine Builder Admin — Password Recovery",
        priority: "high",
        text: `Your admin password recovery PIN is ${code}. It will expire in 15 minutes.`,
        html: `<b>Your admin password recovery PIN is ${code}.</b><br>It will expire in 15 minutes.`,
      });
    } catch (error) {
      logger.error("[admin-forgot-password] Error sending recovery email:", error);
    }

    return successResponse();
  });

  app.post("/api/admin/auth/reset-password", async (c) => {
    const limited = await enforceRateLimit(c, "authStrict");
    if (limited) {
      return limited;
    }

    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid request body" }, 400);
    }
    const parsed = parseWith(AdminResetPasswordSchema, body);
    if (!parsed.success) {
      return c.json(z.treeifyError(parsed.error), 400);
    }
    const data = parsed.data;
    const db = getDb(c.env);

    const recovery = await db
      .select()
      .from(adminRecoveryCode)
      .where(and(eq(adminRecoveryCode.email, data.email), eq(adminRecoveryCode.code, data.code)))
      .get();
    if (!recovery) {
      return c.json({ error: true, message: "Invalid or expired recovery code" }, 400);
    }

    if (Date.now() > recovery.expiresAt.getTime()) {
      await db.delete(adminRecoveryCode).where(eq(adminRecoveryCode.id, recovery.id));
      return c.json({ error: true, message: "Recovery code has expired. Request a new one." }, 400);
    }

    const passwordHash = await hashPasswordKey(data.newPasswordKey, c.env.PASSWORD_PEPPER);
    const now = new Date();
    try {
      // Atomic: password update, code removal and revocation of every admin session.
      await db.batch([
        db
          .update(adminUser)
          .set({
            passwordHash,
            passwordSalt: data.newPasswordSalt,
            passwordIterations: data.newPasswordIterations,
            passwordAlgo: PASSWORD_ALGO,
            updatedAt: now,
          })
          .where(eq(adminUser.email, data.email)),
        db.delete(adminRecoveryCode).where(eq(adminRecoveryCode.email, data.email)),
        db
          .delete(adminSession)
          .where(
            inArray(
              adminSession.adminUserId,
              db
                .select({ id: adminUser.id })
                .from(adminUser)
                .where(eq(adminUser.email, data.email)),
            ),
          ),
      ]);
    } catch (error) {
      logger.error("[admin-reset-password] Transaction error:", error);
      return c.json({ error: true, message: "Unable to reset password" }, 500);
    }

    return c.json(
      { success: true, message: "Password reset successfully. You can now sign in." },
      200,
    );
  });

  app.post("/api/admin/auth/change-password", async (c) => {
    const access = await requireAdmin(c);
    if (!access.ok) {
      return access.response;
    }

    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid request body" }, 400);
    }
    const parsed = parseWith(AdminChangePasswordSchema, body);
    if (!parsed.success) {
      return c.json(z.treeifyError(parsed.error), 400);
    }
    const data = parsed.data;
    const db = getDb(c.env);

    const admin = await db
      .select({ passwordHash: adminUser.passwordHash })
      .from(adminUser)
      .where(eq(adminUser.id, access.adminUserId))
      .get();
    if (!admin) {
      return c.json({ error: true, message: "Unable to process request" }, 500);
    }

    const passwordValid = await verifyPasswordKey(
      data.currentPasswordKey,
      admin.passwordHash,
      c.env.PASSWORD_PEPPER,
    );
    if (!passwordValid) {
      return c.json({ error: true, message: "Current password is incorrect" }, 400);
    }

    const passwordHash = await hashPasswordKey(data.newPasswordKey, c.env.PASSWORD_PEPPER);
    try {
      await db
        .update(adminUser)
        .set({
          passwordHash,
          passwordSalt: data.newPasswordSalt,
          passwordIterations: data.newPasswordIterations,
          passwordAlgo: PASSWORD_ALGO,
          updatedAt: new Date(),
        })
        .where(eq(adminUser.id, access.adminUserId));
    } catch (error) {
      logger.error("[admin-change-password] Error updating password:", error);
      return c.json({ error: true, message: "Unable to update password" }, 500);
    }

    return c.json({ success: true, message: "Password updated successfully" }, 200);
  });
}
