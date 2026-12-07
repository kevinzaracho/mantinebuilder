import { sql } from "drizzle-orm";
import { HOUR_MS } from "@shared/constants/durations";
import type { Db } from "../../db/client";
import { rateLimitCounter } from "../../db/schema";
import { type Env, isProduction } from "../../env";

/**
 * Invitation emails per user per hour. Every address in an invite or resend request counts,
 * so one account cannot turn the API into a mailer. Stored in the same fixed-window counter
 * table as the other long-window rate limits, under its own key.
 */

export const INVITE_QUOTA_WINDOW_MS = HOUR_MS;

export function inviteQuotaKey(userId: string): string {
  return `invite:${userId}`;
}

export function inviteQuotaMax(env: Pick<Env, "ENVIRONMENT">): number {
  return isProduction(env) ? 100 : 500;
}

export type InviteQuotaDecision = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/**
 * Adds `amount` emails to the caller's window and reports whether they are still within the
 * quota. The count moves even when the answer is no, as the other counters do.
 */
export async function consumeInviteQuota(
  env: Env,
  db: Db,
  userId: string,
  amount: number,
): Promise<InviteQuotaDecision> {
  const now = Date.now();
  const [row] = await db
    .insert(rateLimitCounter)
    .values({
      key: inviteQuotaKey(userId),
      count: amount,
      resetAt: new Date(now + INVITE_QUOTA_WINDOW_MS),
    })
    .onConflictDoUpdate({
      target: rateLimitCounter.key,
      set: {
        count: sql`CASE WHEN ${rateLimitCounter.resetAt} <= ${now} THEN ${amount} ELSE ${rateLimitCounter.count} + ${amount} END`,
        resetAt: sql`CASE WHEN ${rateLimitCounter.resetAt} <= ${now} THEN ${now + INVITE_QUOTA_WINDOW_MS} ELSE ${rateLimitCounter.resetAt} END`,
      },
    })
    .returning({ count: rateLimitCounter.count, resetAt: rateLimitCounter.resetAt });

  if (!row || row.count <= inviteQuotaMax(env)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil((row.resetAt.getTime() - now) / 1000)),
  };
}
