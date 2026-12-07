import { asc, count, desc, eq, gte, isNull, sql } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import type { Hono } from "hono";
import { getDb } from "../../db/client";
import { aiUsage, proWaitlist, user } from "../../db/schema";
import type { AppContext, AppEnv } from "../../env";
import { paginate, parsePaging, requireAdmin } from "../admin/common";
import { readAiConfig } from "../ai/config";
import { PLAN_FREE, PLAN_PRO, planOf, readPlanLimits, type PlanName } from "./config";
import { PRICES_AS_OF, estimateCostUsd, priceFor } from "./pricing";
import { parseWindowDays, windowStart, zeroFilledDaily } from "./ai-usage-series";

/** How many users the AI usage view lists. */
const TOP_USERS = 10;

/**
 * Admin endpoints for plans and AI usage (the admin gate is the same as every /api/admin route):
 *   GET /api/admin/ai-usage?days=30   requests, tokens and cost estimate per day and per top user
 *   GET /api/admin/plans              users per plan, their limits, waitlist size
 *   GET /api/admin/waitlist?page&pageSize   Pro waitlist, newest first
 */
export function registerPlanAdminRoutes(app: Hono<AppEnv>): void {
  app.get("/api/admin/ai-usage", (c) => handleAdminAiUsage(c));
  app.get("/api/admin/plans", (c) => handleAdminPlans(c));
  app.get("/api/admin/waitlist", (c) => handleAdminWaitlist(c));
}

const dayExpr = sql<string>`date(${aiUsage.createdAt} / 1000, 'unixepoch')`;
const tokenSum = (column: AnySQLiteColumn) => sql<number>`coalesce(sum(${column}), 0)`;

async function handleAdminAiUsage(c: AppContext): Promise<Response> {
  const access = await requireAdmin(c);
  if (!access.ok) return access.response;

  const days = parseWindowDays(new URL(c.req.url).searchParams.get("days"));
  const now = Date.now();
  const fromMs = windowStart(now, days);
  const since = gte(aiUsage.createdAt, new Date(fromMs));
  const db = getDb(c.env);
  const config = readAiConfig(c.env);
  const price = priceFor(config.model);

  const [dailyRows, topRows] = await Promise.all([
    db
      .select({
        date: dayExpr,
        requests: count(),
        inputTokens: tokenSum(aiUsage.inputTokens),
        outputTokens: tokenSum(aiUsage.outputTokens),
      })
      .from(aiUsage)
      .where(since)
      .groupBy(dayExpr)
      .orderBy(asc(dayExpr)),
    db
      .select({
        userId: aiUsage.userId,
        username: user.username,
        email: user.email,
        requests: count(),
        inputTokens: tokenSum(aiUsage.inputTokens),
        outputTokens: tokenSum(aiUsage.outputTokens),
      })
      .from(aiUsage)
      .innerJoin(user, eq(user.id, aiUsage.userId))
      .where(since)
      .groupBy(aiUsage.userId, user.username, user.email)
      .orderBy(desc(count()), asc(user.username))
      .limit(TOP_USERS),
  ]);

  const daily = zeroFilledDaily(
    dailyRows.map((row) => ({
      date: row.date,
      requests: row.requests,
      inputTokens: Number(row.inputTokens),
      outputTokens: Number(row.outputTokens),
    })),
    fromMs,
    days,
  ).map((row) => ({
    ...row,
    estimatedCostUsd: estimateCostUsd(row, price),
  }));

  const totals = daily.reduce(
    (sum, row) => ({
      requests: sum.requests + row.requests,
      inputTokens: sum.inputTokens + row.inputTokens,
      outputTokens: sum.outputTokens + row.outputTokens,
    }),
    { requests: 0, inputTokens: 0, outputTokens: 0 },
  );

  return c.json(
    {
      model: config.model,
      pricing: {
        pricesAsOf: PRICES_AS_OF,
        perMillionTokens: price,
      },
      window: {
        days,
        from: new Date(fromMs).toISOString(),
        to: new Date(now).toISOString(),
      },
      totals: {
        ...totals,
        estimatedCostUsd: estimateCostUsd(totals, price),
      },
      daily,
      topUsers: topRows.map((row) => {
        const usage = {
          inputTokens: Number(row.inputTokens),
          outputTokens: Number(row.outputTokens),
        };
        return {
          userId: row.userId,
          username: row.username,
          email: row.email,
          requests: row.requests,
          ...usage,
          estimatedCostUsd: estimateCostUsd(usage, price),
        };
      }),
    },
    200,
  );
}

async function handleAdminPlans(c: AppContext): Promise<Response> {
  const access = await requireAdmin(c);
  if (!access.ok) return access.response;

  const db = getDb(c.env);
  const [planRows, [waitlistRow]] = await Promise.all([
    db
      .select({ plan: user.plan, value: count() })
      .from(user)
      .where(isNull(user.deletedAt))
      .groupBy(user.plan),
    db.select({ value: count() }).from(proWaitlist),
  ]);

  const PLANS: readonly PlanName[] = [PLAN_FREE, PLAN_PRO];
  const users: Record<PlanName, number> = { [PLAN_FREE]: 0, [PLAN_PRO]: 0 };
  for (const row of planRows) {
    users[planOf(row.plan)] += row.value;
  }
  const limits = readPlanLimits(c.env);

  return c.json(
    {
      totalUsers: users[PLAN_FREE] + users[PLAN_PRO],
      waitlistCount: waitlistRow?.value ?? 0,
      plans: PLANS.map((plan) => ({
        plan,
        users: users[plan],
        limits: limits[plan],
      })),
    },
    200,
  );
}

async function handleAdminWaitlist(c: AppContext): Promise<Response> {
  const access = await requireAdmin(c);
  if (!access.ok) return access.response;

  const paging = parsePaging(new URL(c.req.url));
  const db = getDb(c.env);
  const [rows, [totalRow]] = await Promise.all([
    db
      .select({
        id: proWaitlist.id,
        email: proWaitlist.email,
        source: proWaitlist.source,
        createdAt: proWaitlist.createdAt,
        userId: proWaitlist.userId,
        username: user.username,
      })
      .from(proWaitlist)
      .leftJoin(user, eq(user.id, proWaitlist.userId))
      .orderBy(desc(proWaitlist.createdAt))
      .limit(paging.pageSize)
      .offset(paging.offset),
    db.select({ value: count() }).from(proWaitlist),
  ]);

  const items = rows.map((row) => ({
    id: row.id,
    email: row.email,
    source: row.source,
    userId: row.userId,
    username: row.username,
    createdAt: row.createdAt.toISOString(),
  }));
  return c.json(paginate(items, totalRow?.value ?? 0, paging), 200);
}
