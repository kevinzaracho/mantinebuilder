import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { avatarR2Key } from "../../lib/avatars";

/** `<createId()>.<png|jpg|webp>`. Anything else is rejected before touching R2. */
const AVATAR_FILENAME = /^[A-Za-z0-9_-]+\.(png|jpg|webp)$/;

/**
 * GET /api/files/avatars/:key. Streams the R2 object with an immutable cache header
 * (avatar filenames change when the avatar changes).
 */
export function registerFileRoutes(app: Hono<AppEnv>): void {
  app.get("/api/files/avatars/:key", async (c) => {
    const key = c.req.param("key");
    if (!AVATAR_FILENAME.test(key)) {
      return c.text("Not Found", 404);
    }

    const object = await c.env.FILES.get(avatarR2Key(key));
    if (!object) {
      return c.text("Not Found", 404);
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    headers.set("ETag", object.httpEtag);
    return new Response(object.body, { headers });
  });
}
