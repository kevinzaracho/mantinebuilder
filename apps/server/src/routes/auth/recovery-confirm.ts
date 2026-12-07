import { and, eq } from "drizzle-orm";
import { treeifyError } from "zod";
import { ConfirmRecoverySchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { recoveryCode, user } from "../../db/schema";
import type { AppContext } from "../../env";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { PASSWORD_ALGO, hashPasswordKey } from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";
import { findActiveUserByIdentifier } from "./shared";

/**
 * POST /api/auth/recovery/email/confirm (also POST /api/auth/reset-password).
 * Sets the new derived key and deletes the recovery code in one batch. Existing sessions are
 * not revoked, as in the Node server.
 */
export async function confirmRecoveryCode(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStrict");
  if (limited) {
    return limited;
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request body" }, 400);
  }

  const parsed = parseWith(ConfirmRecoverySchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }
  const input = parsed.data;
  const identifier = input.identifier ?? input.email ?? "";
  const db = getDb(c.env);

  const account = await findActiveUserByIdentifier(db, identifier);
  if (!account) {
    return c.json({ error: true, message: "Invalid code" }, 400);
  }

  const recovery = await db
    .select()
    .from(recoveryCode)
    .where(and(eq(recoveryCode.email, account.email), eq(recoveryCode.code, input.code)))
    .get();
  if (!recovery) {
    return c.json({ error: true, message: "Invalid code" }, 400);
  }
  if (new Date() > recovery.expiresAt) {
    return c.json({ error: true, message: "Code expired" }, 400);
  }

  const passwordHash = await hashPasswordKey(input.newPasswordKey, c.env.PASSWORD_PEPPER);

  try {
    await db.batch([
      db
        .update(user)
        .set({
          passwordHash,
          passwordSalt: input.newPasswordSalt,
          passwordIterations: input.newPasswordIterations,
          passwordAlgo: PASSWORD_ALGO,
          updatedAt: new Date(),
        })
        .where(eq(user.id, account.id)),
      db.delete(recoveryCode).where(eq(recoveryCode.id, recovery.id)),
    ]);
  } catch (error) {
    logger.error("[recovery/confirm] Batch error:", error);
    return c.json({ error: true, message: "Unable to update password" }, 500);
  }

  return c.json({ success: true, message: "Password updated successfully" }, 200);
}
