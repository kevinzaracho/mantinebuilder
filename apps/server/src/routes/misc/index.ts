import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { registerDevRoutes } from "./dev";
import { registerErrorLogRoute } from "./error-log";
import { registerFileRoutes } from "./files";
import { registerLegalRoutes } from "./legal";
import { registerReviewRoute } from "./review";
import { registerUserRoutes } from "./user";

/**
 * Health, dev-only tools and the small routes: legal documents, experience reviews, error
 * logs, user locale and avatar, and the avatar file route.
 */
export function registerMiscRoutes(app: Hono<AppEnv>): void {
  app.get("/api/health", (c) => c.json({ status: "ok" }, 200));
  registerDevRoutes(app);
  registerLegalRoutes(app);
  registerReviewRoute(app);
  registerErrorLogRoute(app);
  registerUserRoutes(app);
  registerFileRoutes(app);
}
