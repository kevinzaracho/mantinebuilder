import { and, eq, isNull } from "drizzle-orm";
import { PASSWORD_RESET_REQUIRED } from "@shared/auth/protocol";
import { SESSION_DURATION_MS, getExpirationDate } from "@shared/constants/durations";
import type { Db } from "../../db/client";
import { createId } from "../../db/ids";
import { user } from "../../db/schema";
import type { AppContext } from "../../env";
import { randomToken, sha256Base64Url } from "../../lib/crypto";

/** 409 for accounts still on bcrypt: they must reset their password by email code. */
export function legacyPasswordResponse(c: AppContext): Response {
  return c.json(
    {
      error: true,
      code: PASSWORD_RESET_REQUIRED,
      message:
        "This account must be reset with a verification code sent to your email before it can change its password.",
    },
    409,
  );
}

/** Login identifiers containing "@" are emails; anything else is a username. */
export function isEmailIdentifier(identifier: string): boolean {
  return identifier.includes("@");
}

/** Active (non soft-deleted) user matched by email or username. */
export async function findActiveUserByIdentifier(db: Db, identifier: string) {
  const condition = isEmailIdentifier(identifier)
    ? eq(user.email, identifier)
    : eq(user.username, identifier);
  return db
    .select({
      id: user.id,
      email: user.email,
      username: user.username,
      passwordHash: user.passwordHash,
      passwordAlgo: user.passwordAlgo,
      passwordSalt: user.passwordSalt,
      passwordIterations: user.passwordIterations,
      avatarFilename: user.avatarFilename,
    })
    .from(user)
    .where(and(condition, isNull(user.deletedAt)))
    .get();
}

/**
 * Builds a session row for a batch write. Use when the session must be created in the same
 * D1 batch as other statements (the Node server used a transaction for these).
 */
export async function newSessionRecord(
  userId: string,
  userAgent: string | null,
): Promise<{
  token: string;
  expiresAt: Date;
  row: { id: string; tokenHash: string; userId: string; userAgent: string | null; expiresAt: Date };
}> {
  const token = randomToken(32);
  const tokenHash = await sha256Base64Url(token);
  const expiresAt = getExpirationDate(SESSION_DURATION_MS);
  return {
    token,
    expiresAt,
    row: { id: createId(), tokenHash, userId, userAgent, expiresAt },
  };
}

/**
 * Detects a D1 unique-constraint violation on a given table column, e.g. "User.email".
 * Drizzle wraps driver errors, so the message is read from the `cause` chain as well.
 */
export function isUniqueViolation(error: unknown, column: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (current instanceof Error) {
      if (
        current.message.includes("UNIQUE constraint failed") &&
        current.message.includes(column)
      ) {
        return true;
      }
      current = current.cause;
    } else {
      current = undefined;
    }
  }
  return false;
}
