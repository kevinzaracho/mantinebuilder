import { and, eq, isNull } from "drizzle-orm";
import type { Hono } from "hono";
import { ProjectRole, canEdit, hasMinimumRole } from "@shared/roles";
import { DeletePageSchema, DuplicatePageSchema } from "@shared/schemas";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { page, project } from "../../db/schema";
import type { AppEnv } from "../../env";
import { getProjectRole } from "../../lib/access";
import { parseWith, readJsonBody } from "../../lib/http";
import { scheduleRoomNotify } from "../../lib/room-notify";
import { getAuth } from "../../lib/sessions";
import { failure, invalidRequest, unauthorized } from "./shared";

/**
 * DELETE /api/pages/delete. Owners and editors. Soft delete: the row keeps `deletedAt`, so
 * history and previews that point to it stay readable.
 */
export function registerPageDeleteRoute(app: Hono<AppEnv>): void {
  app.delete("/api/pages/delete", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const parsed = parseWith(DeletePageSchema, await readJsonBody(c));
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { pageId } = parsed.data;

    const db = getDb(c.env);
    const target = await db
      .select({ id: page.id, projectId: page.projectId })
      .from(page)
      .where(and(eq(page.id, pageId), isNull(page.deletedAt)))
      .get();
    if (!target) {
      return failure(c, 404, "Page not found");
    }

    const role = await getProjectRole(db, auth.userId, target.projectId);
    if (!role || !canEdit(role)) {
      return failure(c, 403, "Cannot delete this page");
    }

    const now = new Date();
    await db.batch([
      db.update(page).set({ deletedAt: now }).where(eq(page.id, pageId)),
      db.update(project).set({ updatedAt: now }).where(eq(project.id, target.projectId)),
    ]);

    scheduleRoomNotify(c, target.projectId, { kind: "doc-deleted", doc: `page:${pageId}` });

    return c.json({ deleted: true }, 200);
  });
}

/** POST /api/pages/duplicate. Editors and owners. The copy starts without history. */
export function registerPageDuplicateRoute(app: Hono<AppEnv>): void {
  app.post("/api/pages/duplicate", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const parsed = parseWith(DuplicatePageSchema, await readJsonBody(c));
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { pageId, name: customName } = parsed.data;

    const db = getDb(c.env);
    const original = await db
      .select({
        id: page.id,
        name: page.name,
        projectId: page.projectId,
        nodesJson: page.nodesJson,
        settings: page.settings,
      })
      .from(page)
      .where(and(eq(page.id, pageId), isNull(page.deletedAt)))
      .get();
    if (!original) {
      return failure(c, 404, "Page not found");
    }

    const role = await getProjectRole(db, auth.userId, original.projectId);
    if (!role || !hasMinimumRole(role, ProjectRole.EDITOR)) {
      return failure(c, 403, "Cannot duplicate this page");
    }

    const name = customName ?? `${original.name} (copy)`;
    const id = createId();
    await db.batch([
      db.insert(page).values({
        id,
        name,
        projectId: original.projectId,
        nodesJson: original.nodesJson,
        settings: original.settings,
      }),
      db.update(project).set({ updatedAt: new Date() }).where(eq(project.id, original.projectId)),
    ]);

    return c.json({ id, name }, 201);
  });
}
