import { and, eq, isNull } from "drizzle-orm";
import type { Hono } from "hono";
import { ProjectRole, hasMinimumRole } from "@shared/roles";
import { NewPageSchema, UpdatePageSchema, createDefaultPageNodes } from "@shared/schemas";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { page, project } from "../../db/schema";
import type { AppEnv } from "../../env";
import { checkProjectAccess, getProjectRole } from "../../lib/access";
import { parseWith, readJsonBody } from "../../lib/http";
import { shouldCreateSnapshot } from "../../lib/history";
import { scheduleRoomNotify } from "../../lib/room-notify";
import { getAuth } from "../../lib/sessions";
import {
  capPageHistory,
  failure,
  insertPageSnapshot,
  invalidRequest,
  latestPageHistoryAt,
  stringField,
  unauthorized,
} from "./shared";

/** POST /api/pages/new (editor or owner of body.projectId). */
export function registerPageCreateRoute(app: Hono<AppEnv>): void {
  app.post("/api/pages/new", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const body = await readJsonBody(c);
    const projectId = stringField(body, "projectId");
    if (!projectId) {
      return unauthorized(c, "Project ID is required");
    }

    const db = getDb(c.env);
    const access = await checkProjectAccess(db, auth.userId, projectId, ProjectRole.EDITOR);
    if (!access.allowed) {
      return failure(c, 403, access.message);
    }

    const parsed = parseWith(NewPageSchema, body);
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { name, nodesJson } = parsed.data;

    const owner = await db
      .select({ id: project.id })
      .from(project)
      .where(and(eq(project.id, projectId), isNull(project.deletedAt)))
      .get();
    if (!owner) {
      return failure(c, 404, "Project not found");
    }

    const id = createId();
    await db.batch([
      db.insert(page).values({
        id,
        name,
        projectId,
        nodesJson: nodesJson ?? createDefaultPageNodes(),
      }),
      db.update(project).set({ updatedAt: new Date() }).where(eq(project.id, projectId)),
    ]);

    return c.json({ id, name }, 201);
  });
}

/**
 * PUT /api/pages/update. Editors and owners. A content change (nodesJson or settings) saves
 * the previous state as a history entry, at most once per 5 minutes.
 */
export function registerPageUpdateRoute(app: Hono<AppEnv>): void {
  app.put("/api/pages/update", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const parsed = parseWith(UpdatePageSchema, await readJsonBody(c));
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { pageId, name, nodesJson, settings } = parsed.data;

    const db = getDb(c.env);
    const current = await db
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
    if (!current) {
      return failure(c, 404, "Page not found");
    }

    const role = await getProjectRole(db, auth.userId, current.projectId);
    if (!role || !hasMinimumRole(role, ProjectRole.EDITOR)) {
      return failure(c, 403, "Cannot edit this page");
    }

    const now = new Date();
    const isContentChange = nodesJson !== undefined || settings !== undefined;
    const pageUpdate = db
      .update(page)
      .set({
        updatedAt: now,
        ...(name !== undefined ? { name } : {}),
        ...(nodesJson !== undefined ? { nodesJson } : {}),
        ...(settings !== undefined ? { settings } : {}),
      })
      .where(eq(page.id, pageId));
    const projectTouch = db
      .update(project)
      .set({ updatedAt: now })
      .where(eq(project.id, current.projectId));

    const latestAt = isContentChange ? await latestPageHistoryAt(db, pageId) : null;
    const snapshot = shouldCreateSnapshot({
      changeType: "update",
      latestCreatedAt: latestAt,
      now: now.getTime(),
    });

    if (isContentChange && snapshot) {
      await db.batch([
        insertPageSnapshot(db, {
          pageId,
          userId: auth.userId,
          nodesJson: current.nodesJson,
          settings: current.settings ?? {},
          changeType: "update",
          description: null,
        }),
        capPageHistory(db, pageId),
        pageUpdate,
        projectTouch,
      ]);
    } else {
      await db.batch([pageUpdate, projectTouch]);
    }

    if (isContentChange) {
      scheduleRoomNotify(c, current.projectId, { kind: "doc-changed", doc: `page:${pageId}` });
    }

    return c.json(
      {
        id: pageId,
        name: name ?? current.name,
        updatedAt: now.toISOString(),
      },
      200,
    );
  });
}
