import { eq } from "drizzle-orm";
import { treeifyError } from "zod";
import { VERIFICATION_CODE_EXPIRY_MS, getExpirationDate } from "@shared/constants/durations";
import { RecoveryEmailSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { recoveryCode } from "../../db/schema";
import type { AppContext } from "../../env";
import { randomDigits } from "../../lib/crypto";
import { sendEmail } from "../../lib/email";
import { parseWith, readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { enforceRateLimit } from "../../lib/rate-limit";
import { findActiveUserByIdentifier } from "./shared";

/**
 * POST /api/auth/recovery/email (also POST /api/auth/forgot-password).
 * Always answers with the same success message for unknown identifiers, so it cannot be
 * used to check whether an account exists.
 */
export async function requestRecoveryCode(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "passwordRecovery");
  if (limited) {
    return limited;
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request body" }, 400);
  }

  const parsed = parseWith(RecoveryEmailSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }

  const db = getDb(c.env);
  const account = await findActiveUserByIdentifier(db, parsed.data.identifier);
  if (!account) {
    return c.json(
      { success: true, message: "If the email exists, a recovery code will be sent" },
      200,
    );
  }

  const code = randomDigits(6);
  const expiresAt = getExpirationDate(VERIFICATION_CODE_EXPIRY_MS);

  try {
    await db.batch([
      db.delete(recoveryCode).where(eq(recoveryCode.email, account.email)),
      db.insert(recoveryCode).values({ id: createId(), email: account.email, code, expiresAt }),
    ]);
  } catch (error) {
    logger.error("[recovery/email] Batch error:", error);
    return c.json({ error: true, message: "Unable to process request" }, 500);
  }

  try {
    await sendEmail(c.env, db, {
      to: account.email,
      subject: "Mantine Builder - Password Recovery",
      priority: "high",
      text: `Hi! Your recovery PIN for Mantine Builder is ${code}. It will expire in 10 minutes.`,
      html: `<b>Hi! Your recovery PIN for Mantine Builder is ${code}. It will expire in 10 minutes.</b>`,
    });
  } catch (error) {
    logger.error("[recovery/email] Error sending email:", error);
    return c.json({ error: true, message: "Unable to send recovery email" }, 500);
  }

  return c.json({ success: true, message: "Recovery code sent to your email" }, 200);
}
