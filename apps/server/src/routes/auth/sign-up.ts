import { and, eq, isNull } from "drizzle-orm";
import { treeifyError } from "zod";
import { VERIFICATION_CODE_EXPIRY_MS, getExpirationDate } from "@shared/constants/durations";
import { SignUpSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { registeredCode, user } from "../../db/schema";
import type { AppContext } from "../../env";
import { randomDigits } from "../../lib/crypto";
import { sendEmail } from "../../lib/email";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { PASSWORD_ALGO, hashPasswordKey } from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";
import { isUniqueViolation } from "./shared";

const EMAIL_TAKEN = {
  error: true,
  properties: { email: { errors: ["This email is already registered"] } },
};

const USERNAME_TAKEN = {
  error: true,
  properties: { username: { errors: ["This username is already taken"] } },
};

/**
 * POST /api/auth/sign-up
 * Creates an unverified account and emails a 6-digit PIN. The browser sends the derived
 * password key, salt and iteration count; the server stores a peppered HMAC of the key.
 */
export async function signUp(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "signUp");
  if (limited) {
    return limited;
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request body" }, 400);
  }

  const parsed = parseWith(SignUpSchema, body);
  if (!parsed.success) {
    return c.json(treeifyError(parsed.error), 400);
  }
  const input = parsed.data;
  const db = getDb(c.env);

  const existingUser = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, input.email), isNull(user.deletedAt)))
    .get();
  const pendingRegistration = await db
    .select()
    .from(registeredCode)
    .where(eq(registeredCode.email, input.email))
    .get();

  if (existingUser && pendingRegistration) {
    if (new Date() > pendingRegistration.expiresAt) {
      const newCode = randomDigits(6);
      const newExpiresAt = getExpirationDate(VERIFICATION_CODE_EXPIRY_MS);

      await db
        .update(registeredCode)
        .set({ code: newCode, expiresAt: newExpiresAt })
        .where(eq(registeredCode.email, input.email));

      try {
        await sendEmail(c.env, db, {
          to: input.email,
          subject: "Welcome to Mantine Builder",
          priority: "high",
          text: `Hi! Your PIN for Mantine Builder is ${newCode}. It will expire in 10 minutes.`,
          html: `<b>Hi! Your PIN for Mantine Builder is ${newCode}. It will expire in 10 minutes.</b>`,
        });
      } catch (error) {
        logger.error("[sign-up] Error sending email for expired code:", error);
        return c.json({ error: true, message: "Unable to send verification email" }, 500);
      }

      return c.json({ success: true, message: "New verification code sent" }, 201);
    }

    return c.json(
      {
        error: "There's already a pending registration for this email",
        message: "Please check your email for the verification code",
      },
      400,
    );
  }

  if (existingUser) {
    return c.json(EMAIL_TAKEN, 400);
  }

  const existingUsername = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.username, input.username), isNull(user.deletedAt)))
    .get();
  if (existingUsername) {
    return c.json(USERNAME_TAKEN, 400);
  }

  const passwordHash = await hashPasswordKey(input.passwordKey, c.env.PASSWORD_PEPPER);
  const code = randomDigits(6);
  const expiresAt = getExpirationDate(VERIFICATION_CODE_EXPIRY_MS);

  try {
    // Atomic: the account and its pending code are created together or not at all.
    await db.batch([
      db.insert(user).values({
        id: createId(),
        username: input.username,
        email: input.email,
        passwordHash,
        passwordSalt: input.passwordSalt,
        passwordIterations: input.passwordIterations,
        passwordAlgo: PASSWORD_ALGO,
      }),
      db.insert(registeredCode).values({
        id: createId(),
        email: input.email,
        code,
        expiresAt,
      }),
    ]);
  } catch (error) {
    logger.error("[sign-up] Batch error:", error);
    if (
      isUniqueViolation(error, "User.email") ||
      isUniqueViolation(error, "RegisteredCode.email")
    ) {
      return c.json(EMAIL_TAKEN, 400);
    }
    if (isUniqueViolation(error, "User.username")) {
      return c.json(USERNAME_TAKEN, 400);
    }
    return c.json({ error: true, message: "Unable to create account" }, 500);
  }

  try {
    await sendEmail(c.env, db, {
      to: input.email,
      subject: "Welcome to Mantine Builder",
      priority: "high",
      text: `Hi! Your PIN for Mantine Builder is ${code}. It will expire in 10 minutes.`,
      html: `<b>Hi! Your PIN for Mantine Builder is ${code}. It will expire in 10 minutes.</b>`,
    });
  } catch (error) {
    logger.error("[sign-up] Error sending verification email:", error);
    await db
      .update(registeredCode)
      .set({ emailFailed: true })
      .where(eq(registeredCode.email, input.email));

    return c.json(
      {
        success: true,
        emailFailed: true,
        message:
          "Account created but verification email failed to send. Please request a new code.",
        remainingAttempts: 2,
      },
      201,
    );
  }

  return c.json({ success: true, message: "Verification code sent to your email" }, 201);
}
