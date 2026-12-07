import { and, desc, eq, sql } from "drizzle-orm";
import type { ZodError } from "zod";
import type { PageNode, PageSettings } from "@shared/schemas";
import type { Db } from "../../db/client";
import { createId } from "../../db/ids";
import { pageHistory } from "../../db/schema";
import type { AppContext } from "../../env";
import { HISTORY_MAX_ENTRIES, type HistoryChangeType } from "../../lib/history";

/** `{ error: true, message }` with the given status, as every page route answers. */
export function failure(
  c: AppContext,
  status: 400 | 401 | 403 | 404 | 410 | 500,
  message: string,
): Response {
  return c.json({ error: true, message }, status);
}

/** 400 for a body that does not match the schema. `details` keeps the old `{ name, message }` shape. */
export function invalidRequest(c: AppContext, error: ZodError): Response {
  return c.json(
    {
      error: true,
      message: "Invalid request data",
      details: { name: error.name, message: error.message },
    },
    400,
  );
}

/** The wrappers in the Node server answered every auth failure with this message. */
export function unauthorized(c: AppContext, message: string = "Unauthorized"): Response {
  return c.json({ error: true, message }, 401);
}

/** Latest history timestamp of a page in epoch ms, or null when it has no history. */
export async function latestPageHistoryAt(db: Db, pageId: string): Promise<number | null> {
  const row = await db
    .select({ createdAt: pageHistory.createdAt })
    .from(pageHistory)
    .where(eq(pageHistory.pageId, pageId))
    .orderBy(desc(pageHistory.createdAt))
    .limit(1)
    .get();
  return row ? row.createdAt.getTime() : null;
}

export interface PageSnapshotInput {
  pageId: string;
  userId: string | null;
  nodesJson: PageNode[];
  settings: PageSettings | null;
  changeType: HistoryChangeType;
  description: string | null;
}

/** Insert statement for one history entry. Use inside `db.batch`. */
export function insertPageSnapshot(db: Db, input: PageSnapshotInput) {
  return db.insert(pageHistory).values({
    id: createId(),
    pageId: input.pageId,
    userId: input.userId,
    nodesJson: input.nodesJson,
    settings: input.settings,
    changeType: input.changeType,
    description: input.description,
  });
}

/**
 * Keeps only the newest HISTORY_MAX_ENTRIES rows of a page. Run it after the inserts it
 * should count, inside the same `db.batch`.
 */
export function capPageHistory(db: Db, pageId: string) {
  return db
    .delete(pageHistory)
    .where(
      and(
        eq(pageHistory.pageId, pageId),
        sql`${pageHistory.id} NOT IN (SELECT ${pageHistory.id} FROM ${pageHistory} WHERE ${pageHistory.pageId} = ${pageId} ORDER BY ${pageHistory.createdAt} DESC, ${pageHistory.id} DESC LIMIT ${HISTORY_MAX_ENTRIES})`,
      ),
    );
}

/** Reads `body[field]` when it is a string, as the Node project-auth wrapper did. */
export function stringField(body: unknown, field: string): string | null {
  if (body && typeof body === "object") {
    const value = (body as Record<string, unknown>)[field];
    return typeof value === "string" ? value : null;
  }
  return null;
}
