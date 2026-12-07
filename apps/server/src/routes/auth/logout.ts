import type { AppContext } from "../../env";
import { clearSessionCookie, COOKIE_NAMES, readCookie } from "../../lib/cookies";
import { logger } from "../../lib/logger";
import { deleteSessionByToken } from "../../lib/sessions";
import { getDb } from "../../db/client";

/** POST /api/auth/logout: deletes the session row and clears the cookie. */
export async function authLogout(c: AppContext): Promise<Response> {
  const token = readCookie(c, COOKIE_NAMES.session);
  if (!token) {
    clearSessionCookie(c);
    return c.json({ error: true, message: "Not signed in" }, 400);
  }

  try {
    await deleteSessionByToken(getDb(c.env), token);
  } catch (error) {
    // The cookie is cleared even when the row cannot be removed, as in the Node server.
    logger.error("[logout] Error deleting session:", error);
  }

  clearSessionCookie(c);
  return c.json({ success: true }, 200);
}
