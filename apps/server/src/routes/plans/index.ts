import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { registerPlanAdminRoutes } from "./admin";
import { registerMePlanRoute } from "./me";
import { registerWaitlistRoute } from "./waitlist";

/** Plans: the signed-in user's plan and usage, the Pro waitlist, and the admin plan views. */
export function registerPlanRoutes(app: Hono<AppEnv>): void {
  registerMePlanRoute(app);
  registerWaitlistRoute(app);
  registerPlanAdminRoutes(app);
}
