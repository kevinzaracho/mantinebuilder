import { eq } from "drizzle-orm";
import { treeifyError } from "zod";
import {
  VERIFICATION_MAX_RESEND_ATTEMPTS,
  VERIFICATION_RESEND_COOLDOWN_MS,
} from "@shared/constants/durations";
import { ResendCodeSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { registeredCode } from "../../db/schema";
import type { AppContext } from "../../env";
import { parseWith } from "../../lib/http";
import { enforceRateLimit } from "../../lib/rate-limit";

/**
 * GET /api/auth/sign-up/verification-status?email=
 * Reports the resend state of a pending registration.
 */
export async function signUpVerificationStatus(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStandard");
  if (limited) {
    return limited;
  }

  const email = c.req.query("email");
  if (!email) {
    return c.json({ error: true, message: "Email is required" }, 400);
  }

  const parsed = parseWith(ResendCodeSchema, { email });
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Invalid email", details: treeifyError(parsed.error) },
      400,
    );
  }

  const existing = await getDb(c.env)
    .select({
      emailSentCount: registeredCode.emailSentCount,
      lastEmailSentAt: registeredCode.lastEmailSentAt,
      emailFailed: registeredCode.emailFailed,
      resendBlocked: registeredCode.resendBlocked,
      expiresAt: registeredCode.expiresAt,
    })
    .from(registeredCode)
    .where(eq(registeredCode.email, parsed.data.email))
    .get();

  if (!existing) {
    return c.json({ error: true, message: "No pending registration found for this email" }, 404);
  }

  const timeSinceLastEmail = Date.now() - existing.lastEmailSentAt.getTime();
  const remainingCooldown = Math.max(0, VERIFICATION_RESEND_COOLDOWN_MS - timeSinceLastEmail);
  const canResend =
    remainingCooldown === 0 &&
    !existing.resendBlocked &&
    existing.emailSentCount < VERIFICATION_MAX_RESEND_ATTEMPTS;

  return c.json({
    success: true,
    emailSentCount: existing.emailSentCount,
    maxAttempts: VERIFICATION_MAX_RESEND_ATTEMPTS,
    remainingAttempts: VERIFICATION_MAX_RESEND_ATTEMPTS - existing.emailSentCount,
    emailFailed: existing.emailFailed,
    resendBlocked: existing.resendBlocked,
    canResend,
    cooldownMs: remainingCooldown,
    cooldownMinutes: Math.ceil(remainingCooldown / 60_000),
    codeExpired: new Date() > existing.expiresAt,
  });
}
