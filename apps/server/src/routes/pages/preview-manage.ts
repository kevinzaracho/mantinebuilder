import { eq } from "drizzle-orm";
import type { Hono } from "hono";
import { DeletePreviewSchema, UpdatePreviewSchema } from "@shared/schemas";
import { getDb } from "../../db/client";
import { pagePreview } from "../../db/schema";
import type { AppEnv } from "../../env";
import { parseWith, readJsonBody } from "../../lib/http";
import { getAuth } from "../../lib/sessions";
import { failure, invalidRequest, unauthorized } from "./shared";

/** PATCH /api/preview/update. Only the creator can change `expiresAt` or `isPublic`. */
export function registerPreviewUpdateRoute(app: Hono<AppEnv>): void {
  app.patch("/api/preview/update", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const parsed = parseWith(UpdatePreviewSchema, await readJsonBody(c));
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { previewId, expiresAt, isPublic } = parsed.data;

    if (expiresAt === undefined && isPublic === undefined) {
      return failure(c, 400, "No fields to update");
    }

    const db = getDb(c.env);
    const existing = await db
      .select({ id: pagePreview.id, createdById: pagePreview.createdById })
      .from(pagePreview)
      .where(eq(pagePreview.id, previewId))
      .get();
    if (!existing) {
      return failure(c, 404, "Preview not found");
    }

    if (existing.createdById !== auth.userId) {
      return failure(c, 403, "Access denied - only the creator can update this preview");
    }

    const updated = await db
      .update(pagePreview)
      .set({
        ...(expiresAt !== undefined ? { expiresAt: expiresAt ? new Date(expiresAt) : null } : {}),
        ...(isPublic !== undefined ? { isPublic } : {}),
      })
      .where(eq(pagePreview.id, previewId))
      .returning({
        id: pagePreview.id,
        pageName: pagePreview.pageName,
        expiresAt: pagePreview.expiresAt,
        isPublic: pagePreview.isPublic,
        viewCount: pagePreview.viewCount,
      })
      .get();
    if (!updated) {
      return failure(c, 500, "Unable to update preview");
    }

    return c.json(
      {
        id: updated.id,
        pageName: updated.pageName,
        expiresAt: updated.expiresAt?.toISOString() ?? null,
        isPublic: updated.isPublic,
        viewCount: updated.viewCount,
      },
      200,
    );
  });
}

/** DELETE /api/preview/delete. Only the creator can delete. Previews are hard-deleted. */
export function registerPreviewDeleteRoute(app: Hono<AppEnv>): void {
  app.delete("/api/preview/delete", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const parsed = parseWith(DeletePreviewSchema, await readJsonBody(c));
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { previewId } = parsed.data;

    const db = getDb(c.env);
    const existing = await db
      .select({ id: pagePreview.id, createdById: pagePreview.createdById })
      .from(pagePreview)
      .where(eq(pagePreview.id, previewId))
      .get();
    if (!existing) {
      return failure(c, 404, "Preview not found");
    }

    if (existing.createdById !== auth.userId) {
      return failure(c, 403, "Access denied - only the creator can delete this preview");
    }

    await db.delete(pagePreview).where(eq(pagePreview.id, previewId));

    return c.json({ success: true, message: "Preview deleted" }, 200);
  });
}
