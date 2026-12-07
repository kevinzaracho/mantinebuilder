import { and, eq, isNull } from "drizzle-orm";
import { treeifyError } from "zod";
import { MINUTE_MS } from "@shared/constants/durations";
import { ChangeEmailConfirmSchema, ChangeEmailRequestSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { pendingEmailChange, user } from "../../db/schema";
import type { AppContext } from "../../env";
import { randomDigits } from "../../lib/crypto";
import { sendEmail } from "../../lib/email";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { LEGACY_PASSWORD_ALGO, verifyPasswordKey } from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";
import { getAuth } from "../../lib/sessions";
import { legacyPasswordResponse } from "./shared";

const EMAIL_CHANGE_CODE_MS = 15 * MINUTE_MS;

/**
 * POST /api/auth/change-email: verifies the password and emails a code to the new address.
 * PATCH /api/auth/change-email: confirms the code and swaps the address.
 */
export async function requestEmailChange(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStrict");
  if (limited) {
    return limited;
  }

  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Not authenticated" }, 401);
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request payload" }, 400);
  }

  const parsed = parseWith(ChangeEmailRequestSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }
  const input = parsed.data;
  const db = getDb(c.env);

  const account = await db
    .select({
      email: user.email,
      passwordHash: user.passwordHash,
      passwordAlgo: user.passwordAlgo,
    })
    .from(user)
    .where(and(eq(user.id, auth.userId), isNull(user.deletedAt)))
    .get();
  if (!account) {
    return c.json({ error: true, message: "User not found" }, 401);
  }
  if (account.passwordAlgo === LEGACY_PASSWORD_ALGO) {
    return legacyPasswordResponse(c);
  }

  const passwordValid = await verifyPasswordKey(
    input.passwordKey,
    account.passwordHash,
    c.env.PASSWORD_PEPPER,
  );
  if (!passwordValid) {
    return c.json({ error: true, message: "Password is incorrect" }, 400);
  }

  if (account.email === input.newEmail) {
    return c.json({ error: true, message: "New email is the same as current email" }, 400);
  }

  const taken = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, input.newEmail), isNull(user.deletedAt)))
    .get();
  if (taken) {
    return c.json({ error: true, message: "Email is already in use" }, 400);
  }

  const code = randomDigits(6);
  const expiresAt = new Date(Date.now() + EMAIL_CHANGE_CODE_MS);

  try {
    await db.batch([
      db.delete(pendingEmailChange).where(eq(pendingEmailChange.userId, auth.userId)),
      db.insert(pendingEmailChange).values({
        id: createId(),
        userId: auth.userId,
        newEmail: input.newEmail,
        code,
        expiresAt,
      }),
    ]);
  } catch (error) {
    logger.error("[change-email] Batch error:", error);
    return c.json({ error: true, message: "Unable to process request" }, 400);
  }

  try {
    await sendEmail(c.env, db, {
      to: input.newEmail,
      subject: "Verify your new email - Mantine Builder",
      priority: "high",
      text: `Your verification code is: ${code}\n\nThis code will expire in 15 minutes.`,
      html: `
      <h2>Verify your new email</h2>
      <p>Your verification code is:</p>
      <h1 style="font-size: 32px; letter-spacing: 8px; font-family: monospace;">${code}</h1>
      <p>This code will expire in 15 minutes.</p>
    `,
    });
  } catch (error) {
    logger.error("[change-email] Error sending verification email:", error);
    return c.json({ error: true, message: "Unable to send verification email" }, 500);
  }

  return c.json({ message: "Verification code sent to new email" }, 200);
}

export async function confirmEmailChange(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStrict");
  if (limited) {
    return limited;
  }

  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Not authenticated" }, 401);
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request payload" }, 400);
  }

  const parsed = parseWith(ChangeEmailConfirmSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }
  const db = getDb(c.env);

  const pending = await db
    .select()
    .from(pendingEmailChange)
    .where(eq(pendingEmailChange.userId, auth.userId))
    .get();
  if (!pending) {
    return c.json({ error: true, message: "No pending email change found" }, 400);
  }

  if (new Date() > pending.expiresAt) {
    await db.delete(pendingEmailChange).where(eq(pendingEmailChange.userId, auth.userId));
    return c.json({ error: true, message: "Verification code has expired" }, 400);
  }

  if (pending.code !== parsed.data.code) {
    return c.json({ error: true, message: "Invalid verification code" }, 400);
  }

  try {
    await db.batch([
      db
        .update(user)
        .set({ email: pending.newEmail, updatedAt: new Date() })
        .where(eq(user.id, auth.userId)),
      db.delete(pendingEmailChange).where(eq(pendingEmailChange.userId, auth.userId)),
    ]);
  } catch (error) {
    logger.error("[change-email] Update error:", error);
    return c.json({ error: true, message: "Unable to update email" }, 400);
  }

  return c.json({ message: "Email changed successfully" }, 200);
}
