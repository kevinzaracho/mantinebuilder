import { and, eq, isNull } from "drizzle-orm";
import { treeifyError } from "zod";
import { ChangeUsernameSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { user } from "../../db/schema";
import type { AppContext } from "../../env";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { LEGACY_PASSWORD_ALGO, verifyPasswordKey } from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";
import { getAuth } from "../../lib/sessions";
import { isUniqueViolation, legacyPasswordResponse } from "./shared";

/** POST /api/auth/change-username: verifies the password, then renames the account. */
export async function changeUsername(c: AppContext): Promise<Response> {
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

  const parsed = parseWith(ChangeUsernameSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }
  const input = parsed.data;
  const db = getDb(c.env);

  const account = await db
    .select({
      username: user.username,
      passwordHash: user.passwordHash,
      passwordAlgo: user.passwordAlgo,
    })
    .from(user)
    .where(and(eq(user.id, auth.userId), isNull(user.deletedAt)))
    .get();
  if (!account) {
    return c.json({ error: true, message: "User not found" }, 401);
  }
  if (account.passwordAlgo === LEGACY_PASSWORD_ALGO) {
    return legacyPasswordResponse(c);
  }

  const passwordValid = await verifyPasswordKey(
    input.passwordKey,
    account.passwordHash,
    c.env.PASSWORD_PEPPER,
  );
  if (!passwordValid) {
    return c.json({ error: true, message: "Password is incorrect" }, 400);
  }

  if (account.username === input.newUsername) {
    return c.json({ error: true, message: "New username is the same as current username" }, 400);
  }

  const taken = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.username, input.newUsername), isNull(user.deletedAt)))
    .get();
  if (taken) {
    return c.json({ error: true, message: "Username is already taken" }, 400);
  }

  try {
    await db
      .update(user)
      .set({ username: input.newUsername, updatedAt: new Date() })
      .where(eq(user.id, auth.userId));
  } catch (error) {
    logger.error("[change-username] Update error:", error);
    if (isUniqueViolation(error, "User.username")) {
      return c.json({ error: true, message: "Username is already taken" }, 400);
    }
    return c.json({ error: true, message: "Unable to update username" }, 500);
  }

  return c.json({ message: "Username changed successfully" }, 200);
}
