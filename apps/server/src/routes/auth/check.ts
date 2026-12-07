import { eq } from "drizzle-orm";
import { getDb } from "../../db/client";
import { session, user } from "../../db/schema";
import type { AppContext } from "../../env";
import { sha256Base64Url } from "../../lib/crypto";
import { clearSessionCookie, COOKIE_NAMES, readCookie } from "../../lib/cookies";
import { deleteSessionByToken } from "../../lib/sessions";

/**
 * GET /api/auth/check
 * 200 when the session cookie is valid. Otherwise 401 with the reason the Node server gave,
 * and the session cookie is cleared when the session or its user is gone.
 */
export async function authCheck(c: AppContext): Promise<Response> {
  const token = readCookie(c, COOKIE_NAMES.session);
  if (!token) {
    return c.json({ error: true, message: "No session" }, 401);
  }

  const db = getDb(c.env);
  const tokenHash = await sha256Base64Url(token);
  const row = await db
    .select({
      userId: session.userId,
      expiresAt: session.expiresAt,
      userDeletedAt: user.deletedAt,
      userFound: user.id,
    })
    .from(session)
    .leftJoin(user, eq(user.id, session.userId))
    .where(eq(session.tokenHash, tokenHash))
    .get();

  if (!row) {
    return c.json({ error: true, message: "Invalid session" }, 401);
  }

  if (row.expiresAt.getTime() <= Date.now()) {
    await deleteSessionByToken(db, token);
    clearSessionCookie(c);
    return c.json({ error: true, message: "Session expired" }, 401);
  }

  if (!row.userFound || row.userDeletedAt) {
    await deleteSessionByToken(db, token);
    clearSessionCookie(c);
    return c.json({ error: true, message: "User not found" }, 401);
  }

  return c.json({ success: true }, 200);
}
