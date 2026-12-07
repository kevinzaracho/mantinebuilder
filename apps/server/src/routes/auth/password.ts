import { and, eq, isNull, ne } from "drizzle-orm";
import { treeifyError } from "zod";
import { ChangePasswordSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { session, user } from "../../db/schema";
import type { AppContext } from "../../env";
import { parseWith, readJsonBody } from "../../lib/http";
import {
  LEGACY_PASSWORD_ALGO,
  PASSWORD_ALGO,
  hashPasswordKey,
  verifyPasswordKey,
} from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";
import { getAuth } from "../../lib/sessions";
import { legacyPasswordResponse } from "./shared";

/**
 * POST /api/auth/change-password
 * Verifies the current derived key, stores the new one, and optionally signs out every other
 * session of the user in the same D1 batch.
 */
export async function changePassword(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStrict");
  if (limited) {
    return limited;
  }

  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Not authenticated" }, 401);
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request payload" }, 400);
  }

  const parsed = parseWith(ChangePasswordSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }
  const input = parsed.data;
  const db = getDb(c.env);

  const account = await db
    .select({ passwordHash: user.passwordHash, passwordAlgo: user.passwordAlgo })
    .from(user)
    .where(and(eq(user.id, auth.userId), isNull(user.deletedAt)))
    .get();
  if (!account) {
    return c.json({ error: true, message: "User not found" }, 401);
  }
  if (account.passwordAlgo === LEGACY_PASSWORD_ALGO) {
    return legacyPasswordResponse(c);
  }

  const currentValid = await verifyPasswordKey(
    input.currentPasswordKey,
    account.passwordHash,
    c.env.PASSWORD_PEPPER,
  );
  if (!currentValid) {
    return c.json({ error: true, message: "Current password is incorrect" }, 400);
  }

  const newHash = await hashPasswordKey(input.newPasswordKey, c.env.PASSWORD_PEPPER);
  const updatePassword = db
    .update(user)
    .set({
      passwordHash: newHash,
      passwordSalt: input.newPasswordSalt,
      passwordIterations: input.newPasswordIterations,
      passwordAlgo: PASSWORD_ALGO,
      updatedAt: new Date(),
    })
    .where(eq(user.id, auth.userId));

  if (input.revokeOtherSessions) {
    await db.batch([
      updatePassword,
      db
        .delete(session)
        .where(and(eq(session.userId, auth.userId), ne(session.tokenHash, auth.sessionTokenHash))),
    ]);
  } else {
    await updatePassword;
  }

  return c.json({ message: "Password changed successfully" }, 200);
}
