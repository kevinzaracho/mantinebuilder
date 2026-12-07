import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { registerProjectsRoutes } from "./projects";
import { registerThemeHistoryRoutes } from "./theme-history-routes";
import { registerThemeRoutes } from "./themes";

/** Registers /api/projects/* (projects and themes). */
export function registerProjectRoutes(app: Hono<AppEnv>): void {
  registerProjectsRoutes(app);
  registerThemeRoutes(app);
  registerThemeHistoryRoutes(app);
}
