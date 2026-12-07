import { eq } from "drizzle-orm";
import {
  EASY_SIGNIN_DURATION_MS,
  EASY_SIGNIN_DURATION_SECONDS,
  getExpirationDate,
} from "@shared/constants/durations";
import { getDb, type Db } from "../../db/client";
import { createId } from "../../db/ids";
import { easySignIn } from "../../db/schema";
import type { AppContext } from "../../env";
import { randomToken } from "../../lib/crypto";
import { COOKIE_NAMES, readCookie, setEasySignInCookie } from "../../lib/cookies";
import { logger } from "../../lib/logger";

/** Easy sign-in token row for the `easySignIn` cookie, if it exists. */
export async function easySignInFromCookie(c: AppContext, db: Db = getDb(c.env)) {
  const token = readCookie(c, COOKIE_NAMES.easySignIn);
  if (!token) {
    return undefined;
  }
  return db.select().from(easySignIn).where(eq(easySignIn.token, token)).get();
}

/**
 * Adds `email` to the device's easy sign-in token (creating it when the device has none) and
 * refreshes the 30-day cookie. Failures are logged and do not fail the sign-in.
 */
export async function rememberEasySignIn(c: AppContext, email: string): Promise<void> {
  const db = getDb(c.env);
  const expiresAt = getExpirationDate(EASY_SIGNIN_DURATION_MS);
  const ua = c.req.header("user-agent") || "unknown";
  const cookieToken = readCookie(c, COOKIE_NAMES.easySignIn);

  try {
    const saved = cookieToken
      ? await db.select().from(easySignIn).where(eq(easySignIn.token, cookieToken)).get()
      : undefined;

    if (cookieToken && saved) {
      const emails = Array.from(new Set([...saved.emails, email]));
      await db
        .update(easySignIn)
        .set({ emails, ua, expiresAt })
        .where(eq(easySignIn.token, cookieToken));
      setEasySignInCookie(c, cookieToken, expiresAt, EASY_SIGNIN_DURATION_SECONDS);
      return;
    }

    const token = cookieToken ?? randomToken(32);
    await db.insert(easySignIn).values({
      id: createId(),
      emails: [email],
      token,
      ua,
      expiresAt,
    });
    setEasySignInCookie(c, token, expiresAt, EASY_SIGNIN_DURATION_SECONDS);
  } catch (error) {
    logger.error("[sign-in] Error saving easy sign-in:", error);
  }
}
