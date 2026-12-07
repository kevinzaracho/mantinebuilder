import { isNotNull, lt, or } from "drizzle-orm";
import { DAY_MS } from "@shared/constants/durations";
import { getDb } from "./db/client";
import {
  adminRecoveryCode,
  adminSession,
  devEmail,
  easySignIn,
  errorLog,
  pagePreview,
  pendingEmailChange,
  projectInvitation,
  rateLimitCounter,
  recoveryCode,
  session,
} from "./db/schema";
import type { Env } from "./env";
import { logger } from "./lib/logger";

const DEV_EMAIL_RETENTION_MS = 7 * DAY_MS;
const ERROR_LOG_RETENTION_MS = 30 * DAY_MS;

/**
 * Daily cleanup (cron "17 3 * * *"). Removes rows that can no longer be used:
 * expired sessions, admin sessions, recovery and email-change codes, easy sign-in tokens,
 * expired previews, rate limit counters, captured dev emails older than 7 days and error
 * logs older than 30 days. Project invitations go once they have expired, been accepted or
 * been revoked: none of them can be used again.
 *
 * RegisteredCode and AdminRegisteredCode are not removed: they record that an account still
 * needs email verification, and deleting them would silently verify it at sign-in.
 */
export async function runScheduledCleanup(env: Env, now: number = Date.now()): Promise<void> {
  const db = getDb(env);
  const nowDate = new Date(now);

  await db.batch([
    db.delete(session).where(lt(session.expiresAt, nowDate)),
    db.delete(adminSession).where(lt(adminSession.expiresAt, nowDate)),
    db.delete(recoveryCode).where(lt(recoveryCode.expiresAt, nowDate)),
    db.delete(adminRecoveryCode).where(lt(adminRecoveryCode.expiresAt, nowDate)),
    db.delete(pendingEmailChange).where(lt(pendingEmailChange.expiresAt, nowDate)),
    db.delete(easySignIn).where(lt(easySignIn.expiresAt, nowDate)),
    db.delete(pagePreview).where(lt(pagePreview.expiresAt, nowDate)),
    db.delete(rateLimitCounter).where(lt(rateLimitCounter.resetAt, nowDate)),
    db.delete(devEmail).where(lt(devEmail.createdAt, new Date(now - DEV_EMAIL_RETENTION_MS))),
    db.delete(errorLog).where(lt(errorLog.createdAt, new Date(now - ERROR_LOG_RETENTION_MS))),
    db
      .delete(projectInvitation)
      .where(
        or(
          lt(projectInvitation.expiresAt, nowDate),
          isNotNull(projectInvitation.acceptedAt),
          isNotNull(projectInvitation.revokedAt),
        ),
      ),
  ]);

  logger.info("[scheduled] Cleanup finished");
}
