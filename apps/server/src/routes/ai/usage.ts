import { getDb } from "../../db/client";
import type { AppContext } from "../../env";
import { getAuth } from "../../lib/sessions";
import { aiEnv, readAiConfig } from "./config";
import { quotaStatus } from "./quota";

/** GET /api/ai/usage: today's AI requests for the signed-in user, the daily limit and the reset time. */
export async function handleUsage(c: AppContext): Promise<Response> {
  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Not authenticated" }, 401);
  }
  const config = readAiConfig(aiEnv(c));
  const status = await quotaStatus(getDb(c.env), auth.userId, config, Date.now());
  if (!status) {
    return c.json({ error: true, message: "User not found" }, 401);
  }
  return c.json(
    {
      used: status.used,
      limit: status.limit,
      resetAt: status.resetAt.toISOString(),
      plan: status.plan,
      model: config.model,
    },
    200,
  );
}
