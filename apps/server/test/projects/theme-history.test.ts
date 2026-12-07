import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { theme } from "../../src/db/schema";
import { HISTORY_MAX_ENTRIES } from "../../src/lib/history";
import { type Harness, createHarness } from "../helpers/harness";
import type { TestClient } from "../helpers/client";
import { clientFor, seedProject, seedTheme, seedThemeHistory, seedUser } from "./fixtures";

interface HistoryRow {
  changeType: string;
  description: string | null;
  json: string;
  createdAt: number;
  userId: string | null;
}

interface HistoryPage {
  history: Array<{
    id: string;
    themeId: string;
    userId: string | null;
    json: Record<string, unknown>;
    changeType: string;
    description: string | null;
    createdAt: string;
    user: {
      id: string;
      username: string;
      avatarFilename: string | null;
      avatarUrl: string | null;
    } | null;
  }>;
  nextCursor?: string;
  hasMore: boolean;
}

const MINUTE = 60_000;

describe("theme history: throttling, restore, cap and pagination", () => {
  let harness: Harness;
  let ownerId: string;
  let editorId: string;
  let owner: TestClient;
  let editor: TestClient;
  let viewer: TestClient;
  let projectId: string;

  async function rowsFor(themeId: string): Promise<HistoryRow[]> {
    const result = await harness.env.DB.prepare(
      "SELECT changeType, description, json, createdAt, userId FROM ThemeHistory WHERE themeId = ? ORDER BY createdAt ASC, id ASC",
    )
      .bind(themeId)
      .all<HistoryRow>();
    return result.results;
  }

  beforeAll(async () => {
    harness = await createHarness();
    ownerId = await seedUser(harness, "historyOwner", { avatarFilename: "chistory.webp" });
    editorId = await seedUser(harness, "historyEditor");
    const viewerId = await seedUser(harness, "historyViewer");
    owner = await clientFor(harness, ownerId);
    editor = await clientFor(harness, editorId);
    viewer = await clientFor(harness, viewerId);
    projectId = await seedProject(harness, "History", [
      { userId: ownerId, role: "owner" },
      { userId: editorId, role: "editor" },
      { userId: viewerId, role: "viewer" },
    ]);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("snapshots the previous state on the first content edit, then throttles edits within 5 minutes", async () => {
    const themeId = await seedTheme(harness, projectId, "Throttled", { primaryColor: "red" });

    const first = await owner.put("/api/projects/themes/edit", {
      themeId,
      json: { primaryColor: "green" },
    });
    expect(first.status).toBe(200);
    expect(await owner.json(first)).toEqual({ id: themeId, name: "Throttled" });

    const second = await owner.put("/api/projects/themes/edit", {
      themeId,
      json: { primaryColor: "blue" },
    });
    expect(second.status).toBe(200);

    const rows = await rowsFor(themeId);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.changeType).toBe("update");
    expect(rows[0]?.description).toBeNull();
    expect(JSON.parse(rows[0]?.json ?? "null")).toEqual({ primaryColor: "red" });
    expect(rows[0]?.userId).toBe(ownerId);
  });

  it("creates a new update snapshot when the latest one is at least 5 minutes old", async () => {
    const themeId = await seedTheme(harness, projectId, "Aged", { primaryColor: "navy" });
    await seedThemeHistory(harness, themeId, Date.now() - 6 * MINUTE, { primaryColor: "old" });

    await owner.put("/api/projects/themes/edit", { themeId, json: { primaryColor: "new" } });

    const rows = await rowsFor(themeId);
    expect(rows).toHaveLength(2);
    expect(JSON.parse(rows[1]?.json ?? "null")).toEqual({ primaryColor: "navy" });
  });

  it("does not snapshot name-only edits", async () => {
    const themeId = await seedTheme(harness, projectId, "Rename only");

    await owner.put("/api/projects/themes/edit", { themeId, name: "Renamed" });

    expect(await rowsFor(themeId)).toHaveLength(0);
  });

  it("always records a restore: state before it, the restore, and the new state", async () => {
    const themeId = await seedTheme(harness, projectId, "Restorable", { primaryColor: "black" });
    const historyId = await seedThemeHistory(harness, themeId, Date.now() - 30 * MINUTE, {
      primaryColor: "sepia",
    });
    // A recent edit is throttled, so the restore is the only thing that can add rows.
    await seedThemeHistory(harness, themeId, Date.now() - 2 * MINUTE, { primaryColor: "rose" });
    await owner.put("/api/projects/themes/edit", { themeId, json: { primaryColor: "white" } });
    const before = (await rowsFor(themeId)).length;

    const response = await owner.post("/api/projects/themes/history/restore", {
      themeId,
      historyId,
    });
    const body = await owner.json<{
      success: boolean;
      themeId: string;
      restoredFromId: string;
      updatedAt: string;
    }>(response);

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.themeId).toBe(themeId);
    expect(body.restoredFromId).toBe(historyId);
    expect(body.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const rows = await rowsFor(themeId);
    expect(rows.length).toBe(before + 2);
    const tail = rows.slice(-2);
    expect(tail[0]?.changeType).toBe("update");
    expect(tail[0]?.description).toBe("State before restore");
    expect(JSON.parse(tail[0]?.json ?? "null")).toEqual({ primaryColor: "white" });
    expect(tail[1]?.changeType).toBe("restore");
    expect(tail[1]?.description).toMatch(/^Restored from \d{4}-\d{2}-\d{2}T/);

    const stored = await getDb(harness.env).select().from(theme).where(eq(theme.id, themeId)).get();
    expect(stored?.json).toEqual({ primaryColor: "sepia" });
  });

  it("lets editors restore, forbids viewers with 403, and rejects foreign history ids with 404", async () => {
    const themeId = await seedTheme(harness, projectId, "Restorable");
    const historyId = await seedThemeHistory(harness, themeId, Date.now() - MINUTE, { a: 1 });

    const editorTry = await editor.post("/api/projects/themes/history/restore", {
      themeId,
      historyId,
    });
    expect(editorTry.status).toBe(200);

    const viewerTry = await viewer.post("/api/projects/themes/history/restore", {
      themeId,
      historyId,
    });
    expect(viewerTry.status).toBe(403);
    expect(await viewer.json(viewerTry)).toEqual({
      error: true,
      message: "You need edit access to restore themes",
    });

    const otherTheme = await seedTheme(harness, projectId, "Other");
    const foreign = await owner.post("/api/projects/themes/history/restore", {
      themeId: otherTheme,
      historyId,
    });
    expect(foreign.status).toBe(404);
    expect(await owner.json(foreign)).toEqual({ error: true, message: "History entry not found" });
  });

  it("caps history at the newest 200 entries per theme", async () => {
    const themeId = await seedTheme(harness, projectId, "Capped");
    const base = Date.now() - 60 * MINUTE;
    const insert = harness.env.DB.prepare(
      "INSERT INTO ThemeHistory (id, themeId, userId, json, changeType, description, createdAt) VALUES (?, ?, NULL, '{}', 'update', NULL, ?)",
    );
    const seeded = Array.from({ length: HISTORY_MAX_ENTRIES + 5 }, (_, index) =>
      insert.bind(createId(), themeId, base + index),
    );
    for (let start = 0; start < seeded.length; start += 50) {
      await harness.env.DB.batch(seeded.slice(start, start + 50));
    }
    expect(await rowsFor(themeId)).toHaveLength(HISTORY_MAX_ENTRIES + 5);

    await owner.put("/api/projects/themes/edit", { themeId, json: { primaryColor: "pink" } });

    const rows = await rowsFor(themeId);
    expect(rows).toHaveLength(HISTORY_MAX_ENTRIES);
    expect(rows[0]?.createdAt).toBeGreaterThan(base + 4);
  });

  it("lists history newest first with user info and paginates with a cursor", async () => {
    const themeId = await seedTheme(harness, projectId, "Paged");
    const t0 = Date.now() - 50 * MINUTE;
    const ids = [] as string[];
    for (let index = 0; index < 3; index += 1) {
      ids.push(await seedThemeHistory(harness, themeId, t0 + index * MINUTE, { step: index }));
    }
    // Owner-authored entry so the user object is populated.
    await harness.env.DB.prepare("UPDATE ThemeHistory SET userId = ? WHERE id = ?")
      .bind(ownerId, ids[2] ?? "")
      .run();

    const firstPage = await owner.json<HistoryPage>(
      await owner.get(`/api/projects/themes/history?themeId=${themeId}&limit=2`),
    );

    expect(firstPage.hasMore).toBe(true);
    expect(firstPage.history.map((entry) => entry.id)).toEqual([ids[2], ids[1]]);
    expect(firstPage.nextCursor).toBe(ids[1]);
    expect(firstPage.history[0]?.user).toEqual({
      id: ownerId,
      username: "historyOwner",
      avatarFilename: "chistory.webp",
      avatarUrl: "/api/files/avatars/chistory.webp",
    });
    expect(firstPage.history[1]?.user).toBeNull();
    expect(firstPage.history[0]?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const secondPage = await owner.json<HistoryPage>(
      await owner.get(
        `/api/projects/themes/history?themeId=${themeId}&limit=2&cursor=${firstPage.nextCursor}`,
      ),
    );
    expect(secondPage.history.map((entry) => entry.id)).toEqual([ids[0]]);
    expect(secondPage.hasMore).toBe(false);
    expect(secondPage.nextCursor).toBeUndefined();
  });

  it("returns 404 Theme not found to non-members and 400 without themeId", async () => {
    const themeId = await seedTheme(harness, projectId, "Hidden history");
    const outsider = await clientFor(harness, await seedUser(harness, "historyOutsider"));

    const hidden = await outsider.get(`/api/projects/themes/history?themeId=${themeId}`);
    expect(hidden.status).toBe(404);
    expect(await outsider.json(hidden)).toEqual({ error: true, message: "Theme not found" });

    const missing = await owner.get("/api/projects/themes/history");
    expect(missing.status).toBe(400);
  });
});
