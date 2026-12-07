import { and, eq, isNull } from "drizzle-orm";
import type { Hono } from "hono";
import { getDb } from "../db/client";
import { project, user } from "../db/schema";
import type { AppEnv, Env } from "../env";
import { getProjectRole } from "../lib/access";
import { avatarPublicUrl } from "../lib/avatars";
import { getAuth } from "../lib/sessions";
import {
  encodePeerHeader,
  PEER_HEADER,
  PROJECT_HEADER,
  toRoomRole,
  type RoomPeerHeader,
} from "./peer-headers";

/** Same allowlist as the CORS middleware: a comma-separated list, "*" allows any origin. */
function isAllowedOrigin(env: Pick<Env, "CORS_ALLOWED_ORIGINS">, origin: string): boolean {
  const allowed = env.CORS_ALLOWED_ORIGINS.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return allowed.includes("*") || allowed.includes(origin);
}

/**
 * GET /api/projects/:projectId/room, the WebSocket of a project room.
 *
 * Order: upgrade header (426), allowed origin when the browser sends one (403), session (401),
 * project exists (404), membership (403). Then the socket is handed to the project's Durable
 * Object with a headers set built here from scratch, so no header or cookie from the client
 * reaches the room unless this route put it there.
 */
export function registerRoomRoute(app: Hono<AppEnv>): void {
  app.get("/api/projects/:projectId/room", async (c) => {
    if (c.req.header("upgrade")?.toLowerCase() !== "websocket") {
      return c.text("Expected a WebSocket upgrade", 426);
    }

    const rooms = c.env.ROOMS;
    if (!rooms) {
      return c.json({ error: true, message: "Realtime rooms are not configured" }, 503);
    }

    const origin = c.req.header("origin");
    if (origin && !isAllowedOrigin(c.env, origin)) {
      return c.json({ error: true, message: "Origin not allowed" }, 403);
    }

    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return c.json({ error: true, message: "Unauthorized" }, 401);
    }

    const projectId = c.req.param("projectId");
    const db = getDb(c.env);
    const found = await db
      .select({ deletedAt: project.deletedAt })
      .from(project)
      .where(eq(project.id, projectId))
      .get();
    if (!found || found.deletedAt !== null) {
      return c.json({ error: true, message: "Project not found" }, 404);
    }

    const role = toRoomRole(await getProjectRole(db, auth.userId, projectId));
    if (!role) {
      return c.json({ error: true, message: "Not a member of this project" }, 403);
    }

    const me = await db
      .select({ username: user.username, avatarFilename: user.avatarFilename })
      .from(user)
      .where(and(eq(user.id, auth.userId), isNull(user.deletedAt)))
      .get();
    if (!me) {
      return c.json({ error: true, message: "Unauthorized" }, 401);
    }

    const header: RoomPeerHeader = {
      userId: auth.userId,
      name: me.username,
      avatarUrl: avatarPublicUrl(c.env, me.avatarFilename),
      role,
    };
    const headers = new Headers({ upgrade: "websocket" });
    headers.set(PEER_HEADER, encodePeerHeader(header));
    headers.set(PROJECT_HEADER, projectId);

    const stub = rooms.get(rooms.idFromName(projectId));
    return stub.fetch(new Request("https://room/connect", { headers }));
  });
}
