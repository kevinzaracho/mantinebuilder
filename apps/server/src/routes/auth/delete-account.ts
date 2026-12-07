import { and, eq, isNull } from "drizzle-orm";
import { treeifyError } from "zod";
import { DeleteAccountSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { user } from "../../db/schema";
import type { AppContext } from "../../env";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { LEGACY_PASSWORD_ALGO, verifyPasswordKey } from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";
import { scheduleRoomNotify } from "../../lib/room-notify";
import { getAuth } from "../../lib/sessions";
import { planAccountDeletion } from "./owned-projects";
import { legacyPasswordResponse } from "./shared";

/**
 * POST /api/auth/delete-account: soft-deletes the user (deletedAt). In the same batch it removes
 * their sessions and pending email change, and releases the projects they own (see
 * owned-projects.ts). Email and username stay reserved.
 */
export async function deleteAccount(c: AppContext): Promise<Response> {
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

  const parsed = parseWith(DeleteAccountSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }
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

  const passwordValid = await verifyPasswordKey(
    parsed.data.passwordKey,
    account.passwordHash,
    c.env.PASSWORD_PEPPER,
  );
  if (!passwordValid) {
    return c.json({ error: true, message: "Password is incorrect" }, 400);
  }

  const plan = await planAccountDeletion(db, auth.userId, new Date());
  try {
    await db.batch(plan.batch);
  } catch (error) {
    logger.error("[delete-account] Batch error:", error);
    return c.json({ error: true, message: "Unable to delete account" }, 500);
  }

  // Rooms of the projects it owned re-check their members: a handed-over project shows the new
  // owner, and a deleted project closes its sockets.
  for (const outcome of plan.outcomes) {
    scheduleRoomNotify(c, outcome.projectId, { kind: "members-changed" });
  }

  return c.json({ message: "Account deleted successfully" }, 200);
}
