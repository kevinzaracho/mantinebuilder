import { eq } from "drizzle-orm";
import type { Hono } from "hono";
import { z } from "zod";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { user } from "../../db/schema";
import type { AppEnv } from "../../env";
import {
  AVATAR_CONTENT_TYPES,
  AVATAR_MAX_BYTES,
  avatarExtension,
  avatarR2Key,
  detectImageType,
} from "../../lib/avatars";
import { readJsonBody } from "../../lib/http";
import { logger } from "../../lib/logger";
import { getAuth } from "../../lib/sessions";

const updateLocaleSchema = z.object({
  locale: z.enum(["en", "es"]),
});

/**
 * PUT and GET /api/user/locale, and POST /api/user/avatar.
 * Avatars are stored in R2 as avatars/<id>.<ext>. The client resizes to 256x256 before upload.
 */
export function registerUserRoutes(app: Hono<AppEnv>): void {
  app.put("/api/user/locale", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return c.json({ error: true, message: "Not authenticated" }, 401);
    }

    const body = await readJsonBody(c);
    if (body === undefined) {
      return c.json({ error: true, message: "Invalid request body" }, 400);
    }

    const parsed = updateLocaleSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: true, message: "Invalid locale value. Must be 'en' or 'es'" }, 400);
    }

    const { locale } = parsed.data;
    try {
      await getDb(c.env).update(user).set({ locale }).where(eq(user.id, auth.userId));
    } catch (error) {
      logger.error("[locale] Error updating user locale:", error);
      return c.json({ error: true, message: "Unable to update locale" }, 500);
    }

    return c.json({ success: true, locale }, 200);
  });

  app.get("/api/user/locale", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return c.json({ error: true, message: "Not authenticated" }, 401);
    }

    const row = await getDb(c.env)
      .select({ locale: user.locale })
      .from(user)
      .where(eq(user.id, auth.userId))
      .get();
    if (!row) {
      return c.json({ error: true, message: "User not found" }, 404);
    }

    return c.json({ locale: row.locale }, 200);
  });

  app.post("/api/user/avatar", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return c.json({ error: true, message: "Not authenticated" }, 401);
    }

    const db = getDb(c.env);
    const current = await db
      .select({ id: user.id, avatarFilename: user.avatarFilename })
      .from(user)
      .where(eq(user.id, auth.userId))
      .get();
    if (!current) {
      return c.json({ error: true, message: "User not found" }, 404);
    }

    const form = await c.req.formData().catch(() => undefined);
    if (!form) {
      return c.json({ error: true, message: "Invalid form data" }, 400);
    }

    const avatar = form.get("avatar");
    if (!(avatar instanceof File) || avatar.size === 0) {
      return c.json({ error: true, message: "Invalid avatar file" }, 400);
    }
    if (avatar.size > AVATAR_MAX_BYTES) {
      return c.json({ error: true, message: "Avatar must be 1 MB or smaller" }, 413);
    }

    const bytes = new Uint8Array(await avatar.arrayBuffer());
    const contentType = detectImageType(bytes);
    if (!contentType || !AVATAR_CONTENT_TYPES.includes(contentType)) {
      return c.json({ error: true, message: "Unsupported image type. Use PNG, JPEG or WEBP" }, 400);
    }

    const filename = `${createId()}.${avatarExtension(contentType)}`;
    try {
      await c.env.FILES.put(avatarR2Key(filename), bytes, {
        httpMetadata: { contentType },
      });
    } catch (error) {
      logger.error("[avatar] Error uploading to storage:", error);
      return c.json({ error: true, message: "Unable to upload avatar" }, 500);
    }

    try {
      await db.update(user).set({ avatarFilename: filename }).where(eq(user.id, current.id));
    } catch (error) {
      logger.error("[avatar] Error updating user:", error);
      await c.env.FILES.delete(avatarR2Key(filename));
      return c.json({ error: true, message: "Unable to save avatar" }, 500);
    }

    if (current.avatarFilename) {
      try {
        await c.env.FILES.delete(avatarR2Key(current.avatarFilename));
      } catch (error) {
        // Non-critical: the old object is orphaned but unreferenced.
        logger.error("[avatar] Error deleting old avatar:", error);
      }
    }

    return c.json({ success: true, message: "Avatar updated" }, 200);
  });
}
