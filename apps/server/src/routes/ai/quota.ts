import { and, count, eq, gte } from "drizzle-orm";
import { getDb, type Db } from "../../db/client";
import { createId } from "../../db/ids";
import { aiUsage, user } from "../../db/schema";
import type { AiConfig } from "./config";

/**
 * Daily request quotas. One AiUsage row is one request. The row is written before the upstream
 * call and deleted again if the upstream refuses the request, so a failed call does not use up
 * the quota. The day is the UTC day.
 */

export const PRO_PLAN = "pro";

/** Start of the UTC day that contains `now`, in epoch milliseconds. */
export function utcDayStart(now: number): number {
  const date = new Date(now);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** The instant the quota resets: the next UTC midnight. */
export function nextUtcMidnight(now: number): Date {
  return new Date(utcDayStart(now) + 24 * 60 * 60 * 1000);
}

/** Limit for a plan. Only "pro" gets the pro limit; every other plan is treated as free. */
export function dailyLimitFor(plan: string, config: AiConfig): number {
  return plan === PRO_PLAN ? config.dailyLimits.pro : config.dailyLimits.free;
}

export interface QuotaStatus {
  plan: string;
  used: number;
  limit: number;
  resetAt: Date;
}

/** Plan, requests used today and the limit for a user. Null when the user does not exist. */
export async function quotaStatus(
  db: Db,
  userId: string,
  config: AiConfig,
  now: number,
): Promise<QuotaStatus | null> {
  const row = await db.select({ plan: user.plan }).from(user).where(eq(user.id, userId)).get();
  if (!row) return null;
  const [usedRow] = await db
    .select({ value: count() })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), gte(aiUsage.createdAt, new Date(utcDayStart(now)))));
  return {
    plan: row.plan,
    used: usedRow?.value ?? 0,
    limit: dailyLimitFor(row.plan, config),
    resetAt: nextUtcMidnight(now),
  };
}

/** Writes the usage row for a request that is about to go upstream. Returns its id. */
export async function recordRequest(
  db: Db,
  input: { userId: string; projectId: string; feature: string; now: number },
): Promise<string> {
  const id = createId();
  await db.insert(aiUsage).values({
    id,
    userId: input.userId,
    projectId: input.projectId,
    feature: input.feature,
    inputTokens: 0,
    outputTokens: 0,
    createdAt: new Date(input.now),
  });
  return id;
}

/**
 * Stores the token counts read from the upstream stream. A stream that reported no usage leaves
 * the row at zero, as it was written.
 */
export async function recordUsage(
  db: Db,
  usageId: string,
  totals: { inputTokens: number; outputTokens: number },
): Promise<void> {
  if (totals.inputTokens === 0 && totals.outputTokens === 0) return;
  await db
    .update(aiUsage)
    .set({ inputTokens: totals.inputTokens, outputTokens: totals.outputTokens })
    .where(eq(aiUsage.id, usageId));
}

/** Removes a usage row when the upstream call never produced a response. */
export async function releaseRequest(env: { DB: D1Database }, usageId: string): Promise<void> {
  await getDb(env).delete(aiUsage).where(eq(aiUsage.id, usageId));
}
