import { eq } from "drizzle-orm";
import { treeifyError } from "zod";
import { SESSION_DURATION_MS, getExpirationDate } from "@shared/constants/durations";
import { PASSWORD_RESET_REQUIRED } from "@shared/auth/protocol";
import { LoginSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { registeredCode } from "../../db/schema";
import type { AppContext } from "../../env";
import { setSessionCookie } from "../../lib/cookies";
import { issueSession } from "../../lib/sessions";
import { parseWith, readJsonBody } from "../../lib/http";
import { LEGACY_PASSWORD_ALGO, verifyPasswordKey } from "../../lib/passwords";
import { enforceRateLimit, resetRateLimit } from "../../lib/rate-limit";
import { rememberEasySignIn } from "./easy-sign-in-store";
import { findActiveUserByIdentifier } from "./shared";

const LEGACY_MESSAGE =
  "This account must be reset with a verification code sent to your email before it can sign in.";

/**
 * POST /api/auth/sign-in
 * Verifies the derived password key against the stored HMAC and starts a session.
 */
export async function signIn(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStrict");
  if (limited) {
    return limited;
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request payload" }, 400);
  }

  const parsed = parseWith(LoginSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }
  const input = parsed.data;
  const db = getDb(c.env);

  const account = await findActiveUserByIdentifier(db, input.identifier);
  if (!account) {
    return c.json({ error: true, message: "Invalid credentials" }, 401);
  }

  if (account.passwordAlgo === LEGACY_PASSWORD_ALGO) {
    return c.json({ error: true, code: PASSWORD_RESET_REQUIRED, message: LEGACY_MESSAGE }, 409);
  }

  const passwordValid = await verifyPasswordKey(
    input.passwordKey,
    account.passwordHash,
    c.env.PASSWORD_PEPPER,
  );
  if (!passwordValid) {
    return c.json({ error: true, message: "Invalid credentials" }, 401);
  }

  const pendingRegistration = await db
    .select({ resendBlocked: registeredCode.resendBlocked })
    .from(registeredCode)
    .where(eq(registeredCode.email, account.email))
    .get();
  if (pendingRegistration) {
    return c.json(
      {
        error: true,
        code: "EMAIL_NOT_VERIFIED",
        message: "Please verify your email before signing in",
        email: account.email,
        resendBlocked: pendingRegistration.resendBlocked,
      },
      403,
    );
  }

  const { token, expiresAt } = await issueSession(db, {
    userId: account.id,
    userAgent: c.req.header("user-agent") || null,
    expiresAt: getExpirationDate(SESSION_DURATION_MS),
  });
  setSessionCookie(c, token, expiresAt);

  if (input.easySignIn) {
    await rememberEasySignIn(c, account.email);
  }

  await resetRateLimit(c, "authStrict");
  return c.json({ success: true }, 200);
}
