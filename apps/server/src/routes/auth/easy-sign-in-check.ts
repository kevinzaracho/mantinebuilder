import { and, inArray, isNull } from "drizzle-orm";
import { treeifyError } from "zod";
import { EasySignInUseSchema } from "@shared/schemas/auth";
import type { EasySignInUnavailableReason } from "@shared/types/auth";
import { getDb, type Db } from "../../db/client";
import { user } from "../../db/schema";
import type { AppContext } from "../../env";
import { avatarPublicUrl } from "../../lib/avatars";
import { COOKIE_NAMES, readCookie, setSessionCookie } from "../../lib/cookies";
import { parseWith, readJsonBody } from "../../lib/http";
import { enforceRateLimit } from "../../lib/rate-limit";
import { logger } from "../../lib/logger";
import { issueSession } from "../../lib/sessions";
import { easySignInFromCookie } from "./easy-sign-in-store";

function unavailable(reason: EasySignInUnavailableReason) {
  return { easySignInAvailable: false, reason } as const;
}

/**
 * Resolves the device's easy sign-in token and the active users it covers.
 * Returns the unavailable reason, or the users (with avatars resolved).
 */
async function resolveEasySignIn(c: AppContext, db: Db) {
  if (!readCookie(c, COOKIE_NAMES.easySignIn)) {
    return { ok: false as const, response: unavailable("no_token") };
  }

  let token: Awaited<ReturnType<typeof easySignInFromCookie>>;
  try {
    token = await easySignInFromCookie(c, db);
  } catch (error) {
    logger.error("[check/easysignin] Error fetching token:", error);
    return { ok: false as const, response: unavailable("error") };
  }

  if (!token || token.expiresAt < new Date()) {
    return { ok: false as const, response: unavailable("token_expired") };
  }

  const emails = token.emails;
  const users =
    emails.length === 0
      ? []
      : await db
          .select({
            id: user.id,
            email: user.email,
            username: user.username,
            avatarFilename: user.avatarFilename,
          })
          .from(user)
          .where(and(inArray(user.email, emails), isNull(user.deletedAt)));

  if (users.length === 0) {
    return { ok: false as const, response: unavailable("user_deleted") };
  }

  return { ok: true as const, users };
}

/** GET /api/auth/check/easysignin: whether the device can sign in without a password. */
export async function checkEasySignIn(c: AppContext): Promise<Response> {
  const db = getDb(c.env);
  const resolved = await resolveEasySignIn(c, db);
  if (!resolved.ok) {
    return c.json(resolved.response, 200);
  }

  const usersWithUa = resolved.users.map((account) => {
    const avatarUrl = avatarPublicUrl(c.env, account.avatarFilename);
    return {
      username: account.username,
      ...(avatarUrl ? { avatarUrl } : {}),
    };
  });

  return c.json({ easySignInAvailable: true, users: usersWithUa }, 200);
}

/**
 * POST /api/auth/check/easysignin/use: signs in as the chosen user of the easy sign-in
 * device. Rate limited like sign-in.
 */
export async function useEasySignIn(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStrict");
  if (limited) {
    return limited;
  }

  const db = getDb(c.env);
  const resolved = await resolveEasySignIn(c, db);
  if (!resolved.ok) {
    return c.json(resolved.response, 200);
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request payload" }, 400);
  }

  const parsed = parseWith(EasySignInUseSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }

  const account = resolved.users.find((candidate) => candidate.username === parsed.data.username);
  if (!account) {
    return c.json(unavailable("user_deleted"), 200);
  }

  const { token, expiresAt } = await issueSession(db, {
    userId: account.id,
    userAgent: c.req.header("user-agent") || null,
  });
  setSessionCookie(c, token, expiresAt);
  return c.json({ success: true }, 200);
}
