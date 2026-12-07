import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { handleMessages } from "./messages";
import { handleUsage } from "./usage";

/**
 * AI routes: the Claude proxy (`/api/ai/v1/messages`, the Messages API as the browser SDK calls it)
 * and today's usage (`/api/ai/usage`). See messages.ts for the request contract.
 */
export function registerAiRoutes(app: Hono<AppEnv>): void {
  app.post("/api/ai/v1/messages", (c) => handleMessages(c));
  app.get("/api/ai/usage", (c) => handleUsage(c));
}
