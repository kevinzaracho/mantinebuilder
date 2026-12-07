import { and, desc, eq, gt, sql } from "drizzle-orm";
import { treeifyError } from "zod";
import { RevokeSessionSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { easySignIn, session, user } from "../../db/schema";
import type { AppContext } from "../../env";
import { readCookie, COOKIE_NAMES } from "../../lib/cookies";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { getAuth } from "../../lib/sessions";
import { summarizeUserAgent } from "./user-agent";

/** GET /api/auth/sessions: active sessions and easy sign-in devices for the current user. */
export async function listSessions(c: AppContext): Promise<Response> {
  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Not authenticated" }, 401);
  }

  const db = getDb(c.env);
  const account = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, auth.userId))
    .get();
  if (!account) {
    return c.json({ error: true, message: "User not found" }, 404);
  }

  const now = new Date();
  const sessions = await db
    .select({
      id: session.id,
      tokenHash: session.tokenHash,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      userAgent: session.userAgent,
    })
    .from(session)
    .where(and(eq(session.userId, auth.userId), gt(session.expiresAt, now)))
    .orderBy(desc(session.createdAt));

  const sessionsToSend = sessions.map((row) => {
    const ua = summarizeUserAgent(row.userAgent);
    return {
      id: row.id,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      deviceModel: ua.deviceModel,
      browser: ua.browser,
      os: ua.os,
      thisDevice: row.tokenHash === auth.sessionTokenHash,
    };
  });

  const easySignIns = await db
    .select({
      id: easySignIn.id,
      emails: easySignIn.emails,
      createdAt: easySignIn.createdAt,
      expiresAt: easySignIn.expiresAt,
      ua: easySignIn.ua,
      token: easySignIn.token,
    })
    .from(easySignIn)
    .where(
      and(
        sql`exists (select 1 from json_each(${easySignIn.emails}) where json_each.value = ${account.email})`,
        gt(easySignIn.expiresAt, now),
      ),
    )
    .orderBy(desc(easySignIn.createdAt));

  const cookieToken = readCookie(c, COOKIE_NAMES.easySignIn);
  const easySignInsToSend = easySignIns.map((token) => {
    const ua = summarizeUserAgent(token.ua);
    return {
      id: token.id,
      ...(token.emails.length > 1 ? { shareWithEmailsCount: token.emails.length } : {}),
      createdAt: token.createdAt,
      expiresAt: token.expiresAt,
      deviceModel: ua.deviceModel,
      browser: ua.browser,
      os: ua.os,
      thisDevice: token.token === cookieToken,
    };
  });

  return c.json({ sessions: sessionsToSend, easySignIns: easySignInsToSend }, 200);
}

/** POST /api/auth/sessions/revoke: deletes another session of the current user. */
export async function revokeSession(c: AppContext): Promise<Response> {
  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Not authenticated" }, 401);
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request payload" }, 400);
  }

  const parsed = parseWith(RevokeSessionSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }
  const db = getDb(c.env);

  const target = await db
    .select({ id: session.id, userId: session.userId, tokenHash: session.tokenHash })
    .from(session)
    .where(eq(session.id, parsed.data.sessionId))
    .get();
  if (!target) {
    return c.json({ error: true, message: "Session not found" }, 404);
  }

  if (target.userId !== auth.userId) {
    return c.json({ error: true, message: "You can only revoke your own sessions" }, 401);
  }

  if (target.tokenHash === auth.sessionTokenHash) {
    return c.json(
      { error: true, message: "Cannot revoke current session. Use logout instead." },
      400,
    );
  }

  try {
    await db.delete(session).where(eq(session.id, target.id));
  } catch (error) {
    logger.error("[revoke] Error deleting session:", error);
    return c.json({ error: true, message: "Unable to revoke session" }, 500);
  }

  return c.json({ success: true, message: "Session revoked successfully" }, 200);
}
