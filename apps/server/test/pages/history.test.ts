import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { ProjectRole } from "@shared/roles";
import { getDb } from "../../src/db/client";
import { page, pageHistory } from "../../src/db/schema";
import { createHarness, type Harness } from "../helpers/harness";
import { actor, sampleNodes, seedHistory, seedPage, seedProject } from "./fixtures";

type Actor = Awaited<ReturnType<typeof actor>>;

const MINUTE = 60_000;

interface HistoryItem {
  id: string;
  changeType: string;
  description: string | null;
  createdAt: string;
  user: {
    id: string;
    username: string;
    avatarFilename: string | null;
    avatarUrl: string | null;
  } | null;
}

describe("page history", () => {
  let harness: Harness;
  let owner: Actor;
  let editor: Actor;
  let viewer: Actor;
  let outsider: Actor;
  let projectId: string;

  beforeAll(async () => {
    harness = await createHarness();
    owner = await actor(harness, "howner");
    editor = await actor(harness, "heditor");
    viewer = await actor(harness, "hviewer");
    outsider = await actor(harness, "houtsider");
    projectId = await seedProject(harness, [
      { userId: owner.userId, role: ProjectRole.OWNER },
      { userId: editor.userId, role: ProjectRole.EDITOR },
      { userId: viewer.userId, role: ProjectRole.VIEWER },
    ]);
  });

  afterAll(async () => {
    await harness.close();
  });

  async function historyRows(pageId: string) {
    return getDb(harness.env)
      .select()
      .from(pageHistory)
      .where(eq(pageHistory.pageId, pageId))
      .all();
  }

  describe("GET /api/pages/history", () => {
    it("returns entries newest first with user info, and paginates with a cursor", async () => {
      const pageId = await seedPage(harness, projectId);
      const now = Date.now();
      const oldest = await seedHistory(harness, pageId, now - 3 * MINUTE, "create", editor.userId);
      const middle = await seedHistory(harness, pageId, now - 2 * MINUTE, "update", editor.userId);
      const newest = await seedHistory(harness, pageId, now - MINUTE, "update", owner.userId);

      const first = await viewer.client.get(`/api/pages/history?pageId=${pageId}&limit=2`);
      expect(first.status).toBe(200);
      const firstBody = await viewer.client.json<{
        history: HistoryItem[];
        nextCursor?: string;
        hasMore: boolean;
      }>(first);
      expect(firstBody.history.map((item) => item.id)).toEqual([newest, middle]);
      expect(firstBody.hasMore).toBe(true);
      expect(firstBody.nextCursor).toBe(middle);
      expect(firstBody.history[0]?.user).toEqual({
        id: owner.userId,
        username: expect.any(String),
        avatarFilename: null,
        avatarUrl: null,
      });
      expect(firstBody.history[0]?.createdAt).toBe(new Date(now - MINUTE).toISOString());

      const second = await viewer.client.get(
        `/api/pages/history?pageId=${pageId}&limit=2&cursor=${middle}`,
      );
      const secondBody = await viewer.client.json<{
        history: HistoryItem[];
        hasMore: boolean;
        nextCursor?: string;
      }>(second);
      expect(secondBody.history.map((item) => item.id)).toEqual([oldest]);
      expect(secondBody.hasMore).toBe(false);
      expect("nextCursor" in secondBody).toBe(false);
    });

    it("answers 404 'Page not found' for outsiders and deleted pages, 400 for a bad limit", async () => {
      const pageId = await seedPage(harness, projectId);

      const outsiderTry = await outsider.client.get(`/api/pages/history?pageId=${pageId}`);
      expect(outsiderTry.status).toBe(404);
      expect(await outsider.client.json(outsiderTry)).toEqual({
        error: true,
        message: "Page not found",
      });

      await getDb(harness.env)
        .update(page)
        .set({ deletedAt: new Date() })
        .where(eq(page.id, pageId));
      expect((await viewer.client.get(`/api/pages/history?pageId=${pageId}`)).status).toBe(404);

      const other = await seedPage(harness, projectId);
      const badLimit = await viewer.client.get(`/api/pages/history?pageId=${other}&limit=abc`);
      expect(badLimit.status).toBe(400);
    });
  });

  describe("POST /api/pages/history/restore", () => {
    it("restores the chosen entry, keeps the previous state and records a restore entry", async () => {
      const pageId = await seedPage(harness, projectId, { nodesJson: sampleNodes("current") });
      const entryAt = Date.now() - 10 * MINUTE;
      const entryId = await seedHistory(harness, pageId, entryAt, "update", owner.userId);

      const response = await editor.client.post("/api/pages/history/restore", {
        pageId,
        historyId: entryId,
      });
      const body = await editor.client.json<{
        success: boolean;
        pageId: string;
        restoredFromId: string;
        updatedAt: string;
      }>(response);

      expect(response.status).toBe(200);
      expect(body).toMatchObject({ success: true, pageId, restoredFromId: entryId });
      expect(typeof body.updatedAt).toBe("string");

      const row = await getDb(harness.env).select().from(page).where(eq(page.id, pageId)).get();
      expect(row?.nodesJson).toEqual(sampleNodes(`v${entryAt}`));

      const rows = await historyRows(pageId);
      const backup = rows.find((item) => item.description === "State before restore");
      const restore = rows.find((item) => item.changeType === "restore");
      expect(backup).toMatchObject({ changeType: "update", nodesJson: sampleNodes("current") });
      expect(restore).toMatchObject({
        changeType: "restore",
        userId: editor.userId,
        nodesJson: sampleNodes(`v${entryAt}`),
        description: `Restored from ${new Date(entryAt).toISOString()}`,
      });
    });

    it("refuses viewers with 403, and answers 404 for an entry that is not on this page", async () => {
      const pageId = await seedPage(harness, projectId);
      const entryId = await seedHistory(harness, pageId, Date.now());

      const denied = await viewer.client.post("/api/pages/history/restore", {
        pageId,
        historyId: entryId,
      });
      expect(denied.status).toBe(403);
      expect(await viewer.client.json(denied)).toEqual({
        error: true,
        message: "Cannot edit this page",
      });

      const otherPage = await seedPage(harness, projectId);
      const missing = await editor.client.post("/api/pages/history/restore", {
        pageId: otherPage,
        historyId: entryId,
      });
      expect(missing.status).toBe(404);
      expect(await editor.client.json(missing)).toEqual({
        error: true,
        message: "History entry not found",
      });
    });
  });

  describe("snapshot throttling and cap", () => {
    it("records one update snapshot for two updates made within 5 minutes", async () => {
      const pageId = await seedPage(harness, projectId, { nodesJson: sampleNodes("a") });

      await editor.client.put("/api/pages/update", { pageId, nodesJson: sampleNodes("b") });
      await editor.client.put("/api/pages/update", { pageId, nodesJson: sampleNodes("c") });

      const updates = (await historyRows(pageId)).filter((item) => item.changeType === "update");
      expect(updates).toHaveLength(1);
      expect(updates[0]?.nodesJson).toEqual(sampleNodes("a"));
    });

    it("records a new update snapshot when the latest one is at least 5 minutes old", async () => {
      const pageId = await seedPage(harness, projectId, { nodesJson: sampleNodes("start") });
      await seedHistory(harness, pageId, Date.now() - 6 * MINUTE, "update");

      await editor.client.put("/api/pages/update", { pageId, nodesJson: sampleNodes("next") });

      const updates = (await historyRows(pageId)).filter((item) => item.changeType === "update");
      expect(updates).toHaveLength(2);
    });

    it("keeps at most 200 history entries per page", async () => {
      const pageId = await seedPage(harness, projectId);
      const base = Date.now() - 24 * 60 * MINUTE;
      for (let index = 0; index < 205; index += 1) {
        await seedHistory(harness, pageId, base + index * MINUTE, "update");
      }
      expect(await historyRows(pageId)).toHaveLength(205);

      const entry = (await historyRows(pageId))[0];
      await editor.client.post("/api/pages/history/restore", { pageId, historyId: entry?.id });

      expect(await historyRows(pageId)).toHaveLength(200);
    });
  });
});
