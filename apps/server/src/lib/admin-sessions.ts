import { and, eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { adminSession, adminUser } from "../db/schema";
import type { AppContext } from "../env";
import { COOKIE_NAMES, readCookie } from "./cookies";
import { sha256Base64Url } from "./crypto";

export type AdminAuthResult =
  | { authenticated: true; adminUserId: string; sessionToken: string; sessionTokenHash: string }
  | { authenticated: false };

/** Resolves the admin session from the `admin_session` cookie. One indexed D1 lookup. */
export async function getAdminAuth(c: AppContext): Promise<AdminAuthResult> {
  const token = readCookie(c, COOKIE_NAMES.adminSession);
  if (!token) {
    return { authenticated: false };
  }

  const tokenHash = await sha256Base64Url(token);
  const db = getDb(c.env);
  const row = await db
    .select({ adminUserId: adminSession.adminUserId, expiresAt: adminSession.expiresAt })
    .from(adminSession)
    .innerJoin(adminUser, eq(adminUser.id, adminSession.adminUserId))
    .where(and(eq(adminSession.tokenHash, tokenHash)))
    .get();

  if (!row) {
    return { authenticated: false };
  }

  if (row.expiresAt.getTime() <= Date.now()) {
    await db.delete(adminSession).where(eq(adminSession.tokenHash, tokenHash));
    return { authenticated: false };
  }

  return {
    authenticated: true,
    adminUserId: row.adminUserId,
    sessionToken: token,
    sessionTokenHash: tokenHash,
  };
}
