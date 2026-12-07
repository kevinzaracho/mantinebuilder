import { and, desc, eq, isNull } from "drizzle-orm";
import type { Hono } from "hono";
import { migrateSavedNodesJson } from "@shared/migrations";
import { GetPageSchema, ListPagesSchema } from "@shared/schemas";
import { getDb } from "../../db/client";
import { page, project } from "../../db/schema";
import type { AppEnv } from "../../env";
import { checkProjectAccess } from "../../lib/access";
import { getAuth } from "../../lib/sessions";
import { parseWith } from "../../lib/http";
import { failure, invalidRequest, unauthorized } from "./shared";

/** GET /api/pages/list?projectId= (any project member). */
export function registerPageListRoute(app: Hono<AppEnv>): void {
  app.get("/api/pages/list", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const projectId = c.req.query("projectId") ?? null;
    if (!projectId) {
      return unauthorized(c, "Project ID is required");
    }

    const db = getDb(c.env);
    const access = await checkProjectAccess(db, auth.userId, projectId);
    if (!access.allowed) {
      return failure(c, 403, access.message);
    }

    const parsed = parseWith(ListPagesSchema, { projectId });
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }

    const owner = await db
      .select({ id: project.id })
      .from(project)
      .where(and(eq(project.id, projectId), isNull(project.deletedAt)))
      .get();
    if (!owner) {
      return failure(c, 404, "Project not found");
    }

    const rows = await db
      .select({ id: page.id, name: page.name, updatedAt: page.updatedAt })
      .from(page)
      .where(and(eq(page.projectId, projectId), isNull(page.deletedAt)))
      .orderBy(desc(page.updatedAt));

    return c.json(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        updatedAt: row.updatedAt.toISOString(),
      })),
      200,
    );
  });
}

/** GET /api/pages/get?pageId= (any project member). */
export function registerPageGetRoute(app: Hono<AppEnv>): void {
  app.get("/api/pages/get", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const parsed = parseWith(GetPageSchema, { pageId: c.req.query("pageId") ?? null });
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }

    const db = getDb(c.env);
    const row = await db
      .select({
        id: page.id,
        name: page.name,
        nodesJson: page.nodesJson,
        settings: page.settings,
        updatedAt: page.updatedAt,
        projectId: page.projectId,
      })
      .from(page)
      .where(and(eq(page.id, parsed.data.pageId), isNull(page.deletedAt)))
      .get();
    if (!row) {
      return failure(c, 404, "Page not found");
    }

    const access = await checkProjectAccess(db, auth.userId, row.projectId);
    if (!access.allowed) {
      return failure(c, 403, "Not a member of this project");
    }

    return c.json(
      {
        id: row.id,
        name: row.name,
        nodesJson: migrateSavedNodesJson(row.nodesJson),
        settings: row.settings,
        updatedAt: row.updatedAt.toISOString(),
      },
      200,
    );
  });
}
