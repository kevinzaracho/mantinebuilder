import { and, desc, eq, notInArray } from "drizzle-orm";
import { createId } from "../../db/ids";
import type { Db } from "../../db/client";
import { themeHistory } from "../../db/schema";
import { HISTORY_MAX_ENTRIES } from "../../lib/history";
import defaultThemeJson from "./default-theme.json";

/**
 * Mantine's serializable DEFAULT_THEME, used when a theme is created without `json`.
 * Snapshot of @mantine/core 8.3.8 (see the report). Regenerate it when Mantine changes.
 */
export const DEFAULT_THEME_JSON: Record<string, unknown> = defaultThemeJson;

/** Stored theme json is an object; legacy rows may hold a JSON string. Same as the Node server. */
export function normalizeThemeJson(value: unknown): unknown {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

/** Insert statement for a theme history entry. Callers put it into a `db.batch`. */
export function themeHistoryInsert(
  db: Db,
  entry: {
    themeId: string;
    userId: string;
    json: Record<string, unknown>;
    changeType: "update" | "restore";
    description: string | null;
    createdAt: Date;
  },
) {
  return db.insert(themeHistory).values({
    id: createId(),
    themeId: entry.themeId,
    userId: entry.userId,
    json: entry.json,
    changeType: entry.changeType,
    description: entry.description,
    createdAt: entry.createdAt,
  });
}

/**
 * Keeps only the newest HISTORY_MAX_ENTRIES rows for a theme. Newest first, ties broken by id.
 * Returns the delete statement for a `db.batch`.
 */
export function themeHistoryPrune(db: Db, themeId: string) {
  const newest = db
    .select({ id: themeHistory.id })
    .from(themeHistory)
    .where(eq(themeHistory.themeId, themeId))
    .orderBy(desc(themeHistory.createdAt), desc(themeHistory.id))
    .limit(HISTORY_MAX_ENTRIES);

  return db
    .delete(themeHistory)
    .where(and(eq(themeHistory.themeId, themeId), notInArray(themeHistory.id, newest)));
}

/** Timestamp (ms) of the latest history entry of a theme, whatever its change type. */
export async function latestThemeSnapshotAt(db: Db, themeId: string): Promise<number | null> {
  const row = await db
    .select({ createdAt: themeHistory.createdAt })
    .from(themeHistory)
    .where(eq(themeHistory.themeId, themeId))
    .orderBy(desc(themeHistory.createdAt), desc(themeHistory.id))
    .limit(1)
    .get();
  return row ? row.createdAt.getTime() : null;
}
