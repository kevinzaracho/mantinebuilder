import { and, eq, isNull } from "drizzle-orm";
import type { Hono } from "hono";
import { CreatePreviewFromNodesSchema, CreatePreviewSchema } from "@shared/schemas";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { page, pagePreview, project, theme } from "../../db/schema";
import type { AppEnv } from "../../env";
import { getProjectRole } from "../../lib/access";
import { parseWith } from "../../lib/http";
import { logger } from "../../lib/logger";
import { getAuth } from "../../lib/sessions";
import { failure, invalidRequest, unauthorized } from "./shared";

/**
 * POST /api/preview/create. Accepts either a full snapshot (`nodesJson`, `pageName`, ...) or
 * `{ pageId }` to snapshot a saved page together with its project's current theme. The body is
 * read with a plain `c.req.json()`: invalid JSON answers 500, as in the Node server.
 */
export function registerPreviewCreateRoute(app: Hono<AppEnv>): void {
  app.post("/api/preview/create", async (c) => {
    const auth = await getAuth(c);
    if (!auth.authenticated) {
      return unauthorized(c);
    }

    const body: unknown = await c.req.json();
    const db = getDb(c.env);

    const fromNodes = parseWith(CreatePreviewFromNodesSchema, body);
    if (fromNodes.success) {
      const data = fromNodes.data;
      if (data.sourceProjectId) {
        const role = await getProjectRole(db, auth.userId, data.sourceProjectId);
        if (!role) {
          return failure(c, 403, "Access denied to source project");
        }
      }

      try {
        const created = await db
          .insert(pagePreview)
          .values({
            id: createId(),
            nodesJson: data.nodesJson,
            pageName: data.pageName,
            sourcePageId: data.sourcePageId ?? null,
            sourceProjectId: data.sourceProjectId ?? null,
            createdById: auth.userId,
            expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
            isPublic: data.isPublic ?? true,
            settings: data.settings ?? null,
            themeJson: data.themeJson ?? null,
          })
          .returning({
            id: pagePreview.id,
            pageName: pagePreview.pageName,
            createdAt: pagePreview.createdAt,
            expiresAt: pagePreview.expiresAt,
            isPublic: pagePreview.isPublic,
          })
          .get();
        if (!created) {
          return failure(c, 500, "Unable to create preview");
        }
        return c.json(previewSummary(created), 201);
      } catch (error) {
        logger.error("[preview/create] Error creating preview from nodes:", error);
        return failure(c, 500, "Unable to create preview");
      }
    }

    const fromPage = parseWith(CreatePreviewSchema, body);
    if (!fromPage.success) {
      return invalidRequest(c, fromPage.error);
    }
    const { pageId, expiresAt, isPublic } = fromPage.data;

    const source = await db
      .select({
        id: page.id,
        name: page.name,
        nodesJson: page.nodesJson,
        settings: page.settings,
        projectId: page.projectId,
      })
      .from(page)
      .where(and(eq(page.id, pageId), isNull(page.deletedAt)))
      .get();
    if (!source) {
      return failure(c, 404, "Page not found");
    }

    const role = await getProjectRole(db, auth.userId, source.projectId);
    if (!role) {
      return failure(c, 403, "Access denied");
    }

    const currentThemeId = await db
      .select({ currentThemeId: project.currentThemeId })
      .from(project)
      .where(eq(project.id, source.projectId))
      .get();
    const currentTheme = currentThemeId?.currentThemeId
      ? await db
          .select({ json: theme.json })
          .from(theme)
          .where(and(eq(theme.id, currentThemeId.currentThemeId), isNull(theme.deletedAt)))
          .get()
      : undefined;

    try {
      const created = await db
        .insert(pagePreview)
        .values({
          id: createId(),
          nodesJson: source.nodesJson,
          pageName: source.name,
          sourcePageId: source.id,
          sourceProjectId: source.projectId,
          createdById: auth.userId,
          expiresAt: expiresAt ? new Date(expiresAt) : null,
          isPublic: isPublic ?? true,
          settings: source.settings,
          themeJson: currentTheme?.json ?? null,
        })
        .returning({
          id: pagePreview.id,
          pageName: pagePreview.pageName,
          createdAt: pagePreview.createdAt,
          expiresAt: pagePreview.expiresAt,
          isPublic: pagePreview.isPublic,
        })
        .get();
      if (!created) {
        return failure(c, 500, "Unable to create preview");
      }
      return c.json(previewSummary(created), 201);
    } catch (error) {
      logger.error("[preview/create] Error creating preview:", error);
      return failure(c, 500, "Unable to create preview");
    }
  });
}

interface PreviewSummaryRow {
  id: string;
  pageName: string;
  createdAt: Date;
  expiresAt: Date | null;
  isPublic: boolean;
}

/** Response of POST /api/preview/create. */
export function previewSummary(row: PreviewSummaryRow) {
  return {
    id: row.id,
    pageName: row.pageName,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    isPublic: row.isPublic,
  };
}
