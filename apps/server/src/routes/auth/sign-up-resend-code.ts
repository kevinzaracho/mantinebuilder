import { eq } from "drizzle-orm";
import { treeifyError } from "zod";
import {
  VERIFICATION_CODE_EXPIRY_MS,
  VERIFICATION_MAX_RESEND_ATTEMPTS,
  VERIFICATION_RESEND_COOLDOWN_MS,
  getExpirationDate,
} from "@shared/constants/durations";
import { ResendCodeSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { registeredCode } from "../../db/schema";
import type { AppContext } from "../../env";
import { randomDigits } from "../../lib/crypto";
import { sendEmail } from "../../lib/email";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { enforceRateLimit } from "../../lib/rate-limit";

const RESEND_BLOCKED_MESSAGE =
  "Maximum verification email attempts reached. Please contact support or create a new account with a different email.";

/**
 * POST /api/auth/sign-up/resend-code
 * Sends a new PIN, subject to a cooldown and a maximum number of attempts.
 */
export async function signUpResendCode(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "passwordRecovery");
  if (limited) {
    return limited;
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request body" }, 400);
  }

  const parsed = parseWith(ResendCodeSchema, body);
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
  const { email } = parsed.data;
  const db = getDb(c.env);

  const existing = await db
    .select()
    .from(registeredCode)
    .where(eq(registeredCode.email, email))
    .get();
  if (!existing) {
    return c.json({ error: true, message: "No pending registration found for this email" }, 400);
  }

  if (existing.resendBlocked) {
    return c.json({ error: true, code: "RESEND_BLOCKED", message: RESEND_BLOCKED_MESSAGE }, 403);
  }

  if (existing.emailSentCount >= VERIFICATION_MAX_RESEND_ATTEMPTS) {
    await db
      .update(registeredCode)
      .set({ resendBlocked: true })
      .where(eq(registeredCode.email, email));
    return c.json({ error: true, code: "RESEND_BLOCKED", message: RESEND_BLOCKED_MESSAGE }, 403);
  }

  const timeSinceLastEmail = Date.now() - existing.lastEmailSentAt.getTime();
  const remainingCooldown = VERIFICATION_RESEND_COOLDOWN_MS - timeSinceLastEmail;
  if (remainingCooldown > 0) {
    const remainingMinutes = Math.ceil(remainingCooldown / 60_000);
    return c.json(
      {
        error: true,
        code: "COOLDOWN_ACTIVE",
        message: `Please wait ${remainingMinutes} minute${remainingMinutes > 1 ? "s" : ""} before requesting a new code.`,
        remainingMs: remainingCooldown,
        remainingMinutes,
      },
      429,
    );
  }

  const newCode = randomDigits(6);
  const expiresAt = getExpirationDate(VERIFICATION_CODE_EXPIRY_MS);
  const newEmailSentCount = existing.emailSentCount + 1;

  try {
    await db
      .update(registeredCode)
      .set({
        code: newCode,
        expiresAt,
        emailSentCount: newEmailSentCount,
        lastEmailSentAt: new Date(),
        emailFailed: false,
      })
      .where(eq(registeredCode.email, email));
  } catch (error) {
    logger.error("[resend-code] Error updating code:", error);
    return c.json({ error: true, message: "Unable to generate new code" }, 500);
  }

  try {
    await sendEmail(c.env, db, {
      to: email,
      subject: "Mantine Builder - New Verification Code",
      priority: "high",
      text: `Hi! Your new PIN for Mantine Builder is ${newCode}. It will expire in 10 minutes.`,
      html: `<b>Hi! Your new PIN for Mantine Builder is ${newCode}. It will expire in 10 minutes.</b>`,
    });
  } catch (error) {
    logger.error("[resend-code] Error sending email:", error);
    await db
      .update(registeredCode)
      .set({ emailFailed: true })
      .where(eq(registeredCode.email, email));

    if (newEmailSentCount >= VERIFICATION_MAX_RESEND_ATTEMPTS) {
      await db
        .update(registeredCode)
        .set({ resendBlocked: true })
        .where(eq(registeredCode.email, email));
      return c.json(
        {
          error: true,
          code: "EMAIL_FAILED_MAX_ATTEMPTS",
          message:
            "Unable to send verification email. Maximum attempts reached. Please contact support or create a new account with a different email.",
        },
        500,
      );
    }

    const remainingAttempts = VERIFICATION_MAX_RESEND_ATTEMPTS - newEmailSentCount;
    return c.json(
      {
        error: true,
        code: "EMAIL_FAILED",
        message: `Unable to send verification email. You have ${remainingAttempts} attempt${remainingAttempts > 1 ? "s" : ""} remaining.`,
        remainingAttempts,
      },
      500,
    );
  }

  const remainingAttempts = VERIFICATION_MAX_RESEND_ATTEMPTS - newEmailSentCount;
  return c.json(
    {
      success: true,
      message: "New verification code sent to your email",
      remainingAttempts,
      emailSentCount: newEmailSentCount,
    },
    200,
  );
}
