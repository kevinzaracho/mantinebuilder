import { and, eq, isNull } from "drizzle-orm";
import { treeifyError } from "zod";
import { ConfirmSignUpSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { registeredCode, session, user } from "../../db/schema";
import type { AppContext } from "../../env";
import { parseWith } from "../../lib/http";
import { logger } from "../../lib/logger";
import { setSessionCookie } from "../../lib/cookies";
import { newSessionRecord } from "./shared";

/**
 * POST /api/auth/sign-up/confirm?email=&code=
 * Verifies the PIN, deletes the pending code and starts a session in one D1 batch.
 */
export async function signUpConfirm(c: AppContext): Promise<Response> {
  const parsed = parseWith(ConfirmSignUpSchema, {
    email: c.req.query("email") ?? null,
    code: c.req.query("code") ?? null,
  });
  if (!parsed.success) {
    return c.json(
      {
        error: true,
        message: "Error parsing confirmation data",
        details: treeifyError(parsed.error),
      },
      400,
    );
  }
  const { email, code } = parsed.data;
  const db = getDb(c.env);

  const account = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, email), isNull(user.deletedAt)))
    .get();
  if (!account) {
    return c.json({ error: true, message: "User not found" }, 404);
  }

  const pending = await db
    .select()
    .from(registeredCode)
    .where(eq(registeredCode.email, email))
    .get();
  if (!pending) {
    return c.json({ error: true, message: "No pending verification found" }, 400);
  }
  if (pending.code !== code) {
    return c.json({ error: true, message: "Invalid code" }, 400);
  }
  if (new Date() > pending.expiresAt) {
    return c.json({ error: true, message: "Code expired" }, 400);
  }

  const { token, expiresAt, row } = await newSessionRecord(
    account.id,
    c.req.header("user-agent") || null,
  );

  try {
    await db.batch([
      db.delete(registeredCode).where(eq(registeredCode.email, email)),
      db.insert(session).values(row),
    ]);
  } catch (error) {
    logger.error("[confirm] Batch error:", error);
    return c.json({ error: true, message: "Unable to complete verification" }, 500);
  }

  setSessionCookie(c, token, expiresAt);
  return c.json({ success: true }, 200);
}
