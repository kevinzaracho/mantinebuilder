import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { registerAdminDashboardRoute } from "./dashboard";
import { registerAdminErrorRoute } from "./errors";
import { registerAdminPasswordRoutes } from "./password";
import { registerAdminPreloginRoute } from "./prelogin";
import { registerAdminProjectRoutes } from "./projects";
import { registerAdminReviewRoute } from "./reviews";
import { registerAdminSessionListRoute } from "./sessions";
import { registerAdminSessionRoutes } from "./session";
import { registerAdminSetupRoutes } from "./setup";
import { registerAdminUserRoutes } from "./users";

/** Registers every /api/admin/* route. Admin auth is a separate cookie and table set. */
export function registerAdminRoutes(app: Hono<AppEnv>): void {
  registerAdminSetupRoutes(app);
  registerAdminPreloginRoute(app);
  registerAdminSessionRoutes(app);
  registerAdminPasswordRoutes(app);
  registerAdminDashboardRoute(app);
  registerAdminUserRoutes(app);
  registerAdminProjectRoutes(app);
  registerAdminSessionListRoute(app);
  registerAdminErrorRoute(app);
  registerAdminReviewRoute(app);
}
