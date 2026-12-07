import { and, eq, isNull } from "drizzle-orm";
import {
  docKind,
  normalizePageDoc,
  type DocKey,
  type PageDoc,
  type ThemeDoc,
} from "@mantinebuilder/collab";
import { migratePageNodesToV9 } from "@shared/migrations";
import type { PageNode, PageSettings } from "@shared/schemas/pages";
import type { Db } from "../db/client";
import { page, project, theme } from "../db/schema";
import { shouldCreateSnapshot } from "../lib/history";
import { capPageHistory, insertPageSnapshot, latestPageHistoryAt } from "../routes/pages/shared";
import {
  latestThemeSnapshotAt,
  normalizeThemeJson,
  themeHistoryInsert,
  themeHistoryPrune,
} from "../routes/projects/theme-shared";
import type { RoomState } from "./doc-replay";

/** The id part of a doc key (`page:<id>` or `theme:<id>`). */
export function docId(doc: DocKey): string {
  return doc.slice(doc.indexOf(":") + 1);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Page doc from a stored row, in canonical form (the room's diffs and ops need it). Saved nodes
 * written for Mantine 8 are migrated to Mantine 9 first; the migration is a no-op for current
 * nodes, so rows that are already on v9 come back unchanged.
 */
export function pageDocFromRow(nodesJson: unknown, settings: unknown): PageDoc {
  const stored = (Array.isArray(nodesJson) ? nodesJson : []) as PageNode[];
  const nodes = migratePageNodesToV9(stored);
  const doc: PageDoc = isRecord(settings)
    ? { nodes, settings: settings as PageSettings }
    : { nodes };
  return normalizePageDoc(doc);
}

/** Theme doc from a stored row. Legacy string rows are parsed, anything else becomes {}. */
export function themeDocFromRow(json: unknown): ThemeDoc {
  const value = normalizeThemeJson(json);
  return { json: isRecord(value) ? value : {} };
}

/**
 * Reads the doc from D1, scoped to the project. Returns null when the doc does not exist, is
 * deleted, or belongs to another project.
 */
export async function readDoc(db: Db, projectId: string, doc: DocKey): Promise<RoomState | null> {
  const id = docId(doc);
  if (docKind(doc) === "page") {
    const row = await db
      .select({ nodesJson: page.nodesJson, settings: page.settings })
      .from(page)
      .where(and(eq(page.id, id), eq(page.projectId, projectId), isNull(page.deletedAt)))
      .get();
    return row ? pageDocFromRow(row.nodesJson, row.settings) : null;
  }
  const row = await db
    .select({ json: theme.json })
    .from(theme)
    .where(and(eq(theme.id, id), eq(theme.projectId, projectId), isNull(theme.deletedAt)))
    .get();
  return row ? themeDocFromRow(row.json) : null;
}

/**
 * Writes a flushed doc to D1 in one batch, with the same history rule as the REST handlers: the
 * history entry keeps the state before the change, at most once per 5 minutes, capped at 200.
 * Returns false when the doc no longer exists.
 */
export async function writeDoc(
  db: Db,
  projectId: string,
  doc: DocKey,
  state: RoomState,
  userId: string,
  now: Date,
): Promise<boolean> {
  const id = docId(doc);
  if (docKind(doc) === "page") {
    const pageState = state as PageDoc;
    const current = await db
      .select({ nodesJson: page.nodesJson, settings: page.settings })
      .from(page)
      .where(and(eq(page.id, id), eq(page.projectId, projectId), isNull(page.deletedAt)))
      .get();
    if (!current) return false;

    const snapshot = shouldCreateSnapshot({
      changeType: "update",
      latestCreatedAt: await latestPageHistoryAt(db, id),
      now: now.getTime(),
    });
    const pageUpdate = db
      .update(page)
      .set({ nodesJson: pageState.nodes, settings: pageState.settings ?? null, updatedAt: now })
      .where(eq(page.id, id));
    const projectTouch = db
      .update(project)
      .set({ updatedAt: now })
      .where(eq(project.id, projectId));

    if (snapshot) {
      await db.batch([
        insertPageSnapshot(db, {
          pageId: id,
          userId,
          nodesJson: current.nodesJson,
          settings: current.settings ?? {},
          changeType: "update",
          description: null,
        }),
        capPageHistory(db, id),
        pageUpdate,
        projectTouch,
      ]);
    } else {
      await db.batch([pageUpdate, projectTouch]);
    }
    return true;
  }

  const themeState = state as ThemeDoc;
  const current = await db
    .select({ json: theme.json })
    .from(theme)
    .where(and(eq(theme.id, id), eq(theme.projectId, projectId), isNull(theme.deletedAt)))
    .get();
  if (!current) return false;

  const snapshot = shouldCreateSnapshot({
    changeType: "update",
    latestCreatedAt: await latestThemeSnapshotAt(db, id),
    now: now.getTime(),
  });
  const themeUpdate = db
    .update(theme)
    .set({ json: themeState.json, updatedAt: now })
    .where(eq(theme.id, id));
  const projectTouch = db.update(project).set({ updatedAt: now }).where(eq(project.id, projectId));

  if (snapshot) {
    await db.batch([
      themeHistoryInsert(db, {
        themeId: id,
        userId,
        json: normalizeThemeJson(current.json) as Record<string, unknown>,
        changeType: "update",
        description: null,
        createdAt: now,
      }),
      themeUpdate,
      projectTouch,
      themeHistoryPrune(db, id),
    ]);
  } else {
    await db.batch([themeUpdate, projectTouch]);
  }
  return true;
}
