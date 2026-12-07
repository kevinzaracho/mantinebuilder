import { and, desc, eq, gt, sql } from "drizzle-orm";
import { treeifyError } from "zod";
import { RemoveEasySignInSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { easySignIn, user } from "../../db/schema";
import type { AppContext } from "../../env";
import { COOKIE_NAMES, readCookie } from "../../lib/cookies";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { getAuth } from "../../lib/sessions";
import { summarizeUserAgent } from "./user-agent";

/** GET /api/auth/easysignin: easy sign-in devices that include the current user. */
export async function listEasySignIns(c: AppContext): Promise<Response> {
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
  const tokens = await db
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
  const toSend = tokens.map((token) => {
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

  return c.json(toSend, 200);
}

/** POST /api/auth/easysignin/delete: removes the current user's email from a device token. */
export async function removeEasySignInEmail(c: AppContext): Promise<Response> {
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

  const body = await readJsonBody(c);
  const parsed = parseWith(RemoveEasySignInSchema, body);
  if (!parsed.success) {
    return c.json(
      {
        error: true,
        message: "Invalid request data",
        details: treeifyError(parsed.error),
      },
      400,
    );
  }
  const { tokenId } = parsed.data;

  const saved = await db
    .select({ id: easySignIn.id, emails: easySignIn.emails })
    .from(easySignIn)
    .where(eq(easySignIn.id, tokenId))
    .get();
  if (!saved || !saved.emails.includes(account.email)) {
    return c.json({ error: true, message: "Easy Sign-In token not found" }, 404);
  }

  const updatedEmails = saved.emails.filter((email) => email !== account.email);
  try {
    await db.update(easySignIn).set({ emails: updatedEmails }).where(eq(easySignIn.id, tokenId));
  } catch (error) {
    logger.error("[easysignin/delete] Error updating token:", error);
    return c.json({ error: true, message: "Unable to remove easy sign-in" }, 500);
  }

  return c.json({ success: true }, 200);
}
