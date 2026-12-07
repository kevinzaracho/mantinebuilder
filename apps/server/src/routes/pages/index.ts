import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { registerPageDeleteRoute, registerPageDuplicateRoute } from "./delete-duplicate";
import { registerPageHistoryListRoute, registerPageRestoreRoute } from "./history";
import { registerPageGetRoute, registerPageListRoute } from "./read";
import { registerPreviewCreateRoute } from "./preview-create";
import { registerPreviewGetRoute, registerPreviewListRoute } from "./preview-read";
import { registerPreviewDeleteRoute, registerPreviewUpdateRoute } from "./preview-manage";
import { registerPageCreateRoute, registerPageUpdateRoute } from "./write";

/** Registers /api/pages/* and /api/preview/*. */
export function registerPageRoutes(app: Hono<AppEnv>): void {
  registerPageListRoute(app);
  registerPageGetRoute(app);
  registerPageCreateRoute(app);
  registerPageUpdateRoute(app);
  registerPageDeleteRoute(app);
  registerPageDuplicateRoute(app);
  registerPageHistoryListRoute(app);
  registerPageRestoreRoute(app);

  registerPreviewCreateRoute(app);
  registerPreviewGetRoute(app);
  registerPreviewListRoute(app);
  registerPreviewUpdateRoute(app);
  registerPreviewDeleteRoute(app);
}
