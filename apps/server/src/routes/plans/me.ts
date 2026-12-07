import type { Hono } from "hono";
import { getDb } from "../../db/client";
import type { AppEnv, AppContext } from "../../env";
import { getAuth } from "../../lib/sessions";
import { readAiConfig } from "../ai/config";
import { quotaStatus } from "../ai/quota";
import { planOf, readPlanLimits } from "./config";
import { countOwnedProjects } from "./usage";

/**
 * GET /api/me/plan: the signed-in user's plan, its limits and today's usage.
 * `limits.projects` and `limits.collaboratorsPerProject` are null when the plan has no limit.
 */
export function registerMePlanRoute(app: Hono<AppEnv>): void {
  app.get("/api/me/plan", (c) => handleMePlan(c));
}

export async function handleMePlan(c: AppContext): Promise<Response> {
  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Unauthorized" }, 401);
  }

  const db = getDb(c.env);
  const quota = await quotaStatus(db, auth.userId, readAiConfig(c.env), Date.now());
  if (!quota) {
    return c.json({ error: true, message: "User not found" }, 401);
  }

  const plan = planOf(quota.plan);
  const limits = readPlanLimits(c.env)[plan];
  const projects = await countOwnedProjects(db, auth.userId);

  return c.json(
    {
      plan,
      limits: {
        projects: limits.projects,
        collaboratorsPerProject: limits.collaboratorsPerProject,
        aiRequestsPerDay: limits.aiRequestsPerDay,
      },
      usage: {
        projects,
        aiRequestsToday: quota.used,
      },
    },
    200,
  );
}
