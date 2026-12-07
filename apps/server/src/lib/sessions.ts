import { and, eq, isNull } from "drizzle-orm";
import { SESSION_DURATION_MS, getExpirationDate } from "@shared/constants/durations";
import { getDb, type Db } from "../db/client";
import { createId } from "../db/ids";
import { session, user } from "../db/schema";
import type { AppContext } from "../env";
import { randomToken, sha256Base64Url } from "./crypto";
import { COOKIE_NAMES, readCookie } from "./cookies";

export type AuthResult =
  | { authenticated: true; userId: string; sessionToken: string; sessionTokenHash: string }
  | { authenticated: false };

/**
 * Resolves the user session from the `session` cookie.
 *
 * One indexed D1 lookup per request: the session row is joined to its user, which also
 * rejects soft-deleted accounts. Expired rows are removed on the way out.
 */
export async function getAuth(c: AppContext): Promise<AuthResult> {
  const token = readCookie(c, COOKIE_NAMES.session);
  if (!token) {
    return { authenticated: false };
  }

  const tokenHash = await sha256Base64Url(token);
  const db = getDb(c.env);
  const row = await db
    .select({ userId: session.userId, expiresAt: session.expiresAt })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .where(and(eq(session.tokenHash, tokenHash), isNull(user.deletedAt)))
    .get();

  if (!row) {
    return { authenticated: false };
  }

  if (row.expiresAt.getTime() <= Date.now()) {
    await db.delete(session).where(eq(session.tokenHash, tokenHash));
    return { authenticated: false };
  }

  return {
    authenticated: true,
    userId: row.userId,
    sessionToken: token,
    sessionTokenHash: tokenHash,
  };
}

/**
 * Creates a session row and returns the raw token for the cookie. Only the SHA-256 of the
 * token is stored.
 */
export async function issueSession(
  db: Db,
  input: { userId: string; userAgent: string | null; expiresAt?: Date },
): Promise<{ token: string; tokenHash: string; expiresAt: Date }> {
  const token = randomToken(32);
  const tokenHash = await sha256Base64Url(token);
  const expiresAt = input.expiresAt ?? getExpirationDate(SESSION_DURATION_MS);

  await db.insert(session).values({
    id: createId(),
    tokenHash,
    userId: input.userId,
    userAgent: input.userAgent,
    expiresAt,
  });

  return { token, tokenHash, expiresAt };
}

export async function deleteSessionByToken(db: Db, token: string): Promise<void> {
  const tokenHash = await sha256Base64Url(token);
  await db.delete(session).where(eq(session.tokenHash, tokenHash));
}
