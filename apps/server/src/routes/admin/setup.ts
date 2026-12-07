import { count, eq } from "drizzle-orm";
import type { Hono } from "hono";
import { z } from "zod";
import { VERIFICATION_CODE_EXPIRY_MS } from "@shared/constants/durations";
import { AdminConfirmEmailSchema, AdminSetupSchema } from "@shared/schemas/admin";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { adminRegisteredCode, adminUser } from "../../db/schema";
import type { AppEnv } from "../../env";
import { PASSWORD_ALGO, hashPasswordKey } from "../../lib/passwords";
import { sendEmail } from "../../lib/email";
import { randomDigits } from "../../lib/crypto";
import { enforceRateLimit } from "../../lib/rate-limit";
import { logger } from "../../lib/logger";
import { parseWith, readJsonBody } from "../../lib/http";

/** Registers the first-run admin setup routes: status, create, confirm the email. */
export function registerAdminSetupRoutes(app: Hono<AppEnv>): void {
  app.get("/api/admin/auth/setup-status", async (c) => {
    const db = getDb(c.env);
    const [row] = await db.select({ value: count() }).from(adminUser);
    return c.json({ adminExists: (row?.value ?? 0) > 0 }, 200);
  });

  app.post("/api/admin/auth/setup", async (c) => {
    const limited = await enforceRateLimit(c, "signUp");
    if (limited) {
      return limited;
    }

    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid request body" }, 400);
    }
    const parsed = parseWith(AdminSetupSchema, body);
    if (!parsed.success) {
      return c.json(z.treeifyError(parsed.error), 400);
    }
    const data = parsed.data;
    const db = getDb(c.env);

    const [countRow] = await db.select({ value: count() }).from(adminUser);
    if ((countRow?.value ?? 0) > 0) {
      return c.json(
        { error: true, message: "An admin account already exists. Setup is disabled." },
        403,
      );
    }

    const byEmail = await db
      .select({ id: adminUser.id })
      .from(adminUser)
      .where(eq(adminUser.email, data.email))
      .get();
    if (byEmail) {
      return c.json(
        { error: true, properties: { email: { errors: ["This email is already in use"] } } },
        400,
      );
    }

    const byUsername = await db
      .select({ id: adminUser.id })
      .from(adminUser)
      .where(eq(adminUser.username, data.username))
      .get();
    if (byUsername) {
      return c.json(
        { error: true, properties: { username: { errors: ["This username is already in use"] } } },
        400,
      );
    }

    const id = createId();
    const now = Date.now();
    const code = randomDigits(6);
    const passwordHash = await hashPasswordKey(data.passwordKey, c.env.PASSWORD_PEPPER);

    // D1 has no interactive transactions. Every statement is conditional on the admin
    // table being empty (or on the admin row this batch just created), so a concurrent
    // setup can never create a second admin. D1 runs a batch atomically. Native prepared
    // statements are used because drizzle's raw `run` cannot be batched on D1.
    try {
      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO "AdminUser" ("id", "username", "email", "passwordHash", "passwordSalt",
             "passwordIterations", "passwordAlgo", "emailVerified", "createdAt", "updatedAt")
           SELECT ?, ?, ?, ?, ?, ?, ?, 0, ?, ?
           WHERE NOT EXISTS (SELECT 1 FROM "AdminUser")`,
        ).bind(
          id,
          data.username,
          data.email,
          passwordHash,
          data.passwordSalt,
          data.passwordIterations,
          PASSWORD_ALGO,
          now,
          now,
        ),
        c.env.DB.prepare(
          `DELETE FROM "AdminRegisteredCode"
           WHERE "email" = ? AND EXISTS (SELECT 1 FROM "AdminUser" WHERE "id" = ?)`,
        ).bind(data.email, id),
        c.env.DB.prepare(
          `INSERT INTO "AdminRegisteredCode" ("id", "email", "code", "expiresAt", "createdAt",
             "emailSentCount", "lastEmailSentAt")
           SELECT ?, ?, ?, ?, ?, 1, ?
           WHERE EXISTS (SELECT 1 FROM "AdminUser" WHERE "id" = ?)`,
        ).bind(createId(), data.email, code, now + VERIFICATION_CODE_EXPIRY_MS, now, now, id),
      ]);
    } catch (error) {
      logger.error("[admin-setup] Transaction error:", error);
      return c.json({ error: true, message: "Unable to process setup" }, 500);
    }

    const created = await db
      .select({ id: adminUser.id })
      .from(adminUser)
      .where(eq(adminUser.id, id))
      .get();
    if (!created) {
      return c.json(
        { error: true, message: "An admin account already exists. Setup is disabled." },
        403,
      );
    }

    try {
      await sendEmail(c.env, db, {
        to: data.email,
        subject: "Mantine Builder Admin — Verify your email",
        priority: "high",
        text: `Your admin verification PIN is ${code}. It will expire in 10 minutes.`,
        html: `<b>Your admin verification PIN is ${code}.</b><br>It will expire in 10 minutes.`,
      });
    } catch (error) {
      logger.error("[admin-setup] Error sending verification email:", error);
      return c.json(
        {
          error: true,
          message: "Account created but failed to send verification email. Try resending.",
        },
        201,
      );
    }

    return c.json(
      {
        success: true,
        message: "Admin account created. Check your email for the verification code.",
      },
      201,
    );
  });

  app.post("/api/admin/auth/setup/confirm", async (c) => {
    const limited = await enforceRateLimit(c, "authStandard");
    if (limited) {
      return limited;
    }

    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid request body" }, 400);
    }
    const parsed = parseWith(AdminConfirmEmailSchema, body);
    if (!parsed.success) {
      return c.json(z.treeifyError(parsed.error), 400);
    }
    const data = parsed.data;
    const db = getDb(c.env);

    const pending = await db
      .select()
      .from(adminRegisteredCode)
      .where(eq(adminRegisteredCode.email, data.email))
      .get();
    if (!pending) {
      return c.json({ error: true, message: "No pending verification found for this email" }, 404);
    }

    if (Date.now() > pending.expiresAt.getTime()) {
      return c.json(
        {
          error: true,
          code: "CODE_EXPIRED",
          message: "Verification code has expired. Request a new one.",
        },
        400,
      );
    }

    if (pending.code !== data.code) {
      return c.json({ error: true, message: "Invalid verification code" }, 400);
    }

    try {
      await db.batch([
        db
          .update(adminUser)
          .set({ emailVerified: true, updatedAt: new Date() })
          .where(eq(adminUser.email, data.email)),
        db.delete(adminRegisteredCode).where(eq(adminRegisteredCode.email, data.email)),
      ]);
    } catch (error) {
      logger.error("[admin-setup-confirm] Transaction error:", error);
      return c.json({ error: true, message: "Unable to complete verification" }, 500);
    }

    return c.json(
      { success: true, message: "Email verified successfully. You can now sign in." },
      200,
    );
  });
}
