import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AppEnv, Env } from "./env";
import { logger } from "./lib/logger";
import { registerAdminRoutes } from "./routes/admin";
import { registerAiRoutes } from "./routes/ai";
import { registerAuthRoutes } from "./routes/auth";
import { registerMiscRoutes } from "./routes/misc";
import { registerPageRoutes } from "./routes/pages";
import { registerPlanRoutes } from "./routes/plans";
import { registerProjectRoutes } from "./routes/projects";
import { registerSharingRoutes } from "./routes/sharing";
import { registerRoomRoute } from "./realtime/room-route";

const ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];

/**
 * Same allowlist logic as the Node server: CORS_ALLOWED_ORIGINS is a comma-separated list,
 * "*" allows any origin (the origin is echoed back so credentials still work).
 */
export function resolveAllowedOrigin(
  env: Pick<Env, "CORS_ALLOWED_ORIGINS">,
  origin: string,
): string | null {
  if (!origin) {
    return null;
  }
  const allowed = env.CORS_ALLOWED_ORIGINS.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (allowed.includes("*")) {
    return origin;
  }
  return allowed.includes(origin) ? origin : null;
}

/** Builds the Hono app. Every route is registered by its area module under src/routes. */
export function createApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use("*", async (c, next) => {
    // WebSocket upgrades (project rooms) answer with a 101 whose headers must stay untouched;
    // their origin is checked by the room route itself.
    if (c.req.header("upgrade")?.toLowerCase() === "websocket") {
      return next();
    }
    const corsMiddleware = cors({
      origin: (origin) => resolveAllowedOrigin(c.env, origin),
      allowMethods: ALLOWED_METHODS,
      maxAge: 86_400,
      credentials: true,
    });
    return corsMiddleware(c, next);
  });

  app.notFound((c) => c.text("Not Found", 404));

  app.onError((error, c) => {
    logger.error(
      `[request] Handler error on ${c.req.method} ${new URL(c.req.url).pathname}:`,
      error,
    );
    return c.json({ error: "Internal Server Error" }, 500);
  });

  registerMiscRoutes(app);
  registerAuthRoutes(app);
  registerProjectRoutes(app);
  registerSharingRoutes(app);
  registerRoomRoute(app);
  registerPageRoutes(app);
  registerAdminRoutes(app);
  registerAiRoutes(app);
  registerPlanRoutes(app);

  return app;
}
