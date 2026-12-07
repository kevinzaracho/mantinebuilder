import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { ProjectRole } from "@shared/roles";
import { getDb } from "../../src/db/client";
import { page } from "../../src/db/schema";
import { createHarness, type Harness } from "../helpers/harness";
import { actor, sampleNodes, seedPage, seedProject } from "./fixtures";

type Actor = Awaited<ReturnType<typeof actor>>;

describe("page delete and duplicate", () => {
  let harness: Harness;
  let owner: Actor;
  let editor: Actor;
  let viewer: Actor;
  let projectId: string;

  beforeAll(async () => {
    harness = await createHarness();
    owner = await actor(harness, "owner");
    editor = await actor(harness, "editor");
    viewer = await actor(harness, "viewer");
    projectId = await seedProject(harness, [
      { userId: owner.userId, role: ProjectRole.OWNER },
      { userId: editor.userId, role: ProjectRole.EDITOR },
      { userId: viewer.userId, role: ProjectRole.VIEWER },
    ]);
  });

  afterAll(async () => {
    await harness.close();
  });

  describe("DELETE /api/pages/delete", () => {
    it("lets an editor soft-delete a page: the row stays, reads treat it as gone", async () => {
      const pageId = await seedPage(harness, projectId, { name: "Doomed" });

      const response = await editor.client.delete("/api/pages/delete", { pageId });

      expect(response.status).toBe(200);
      expect(await editor.client.json(response)).toEqual({ deleted: true });
      const row = await getDb(harness.env).select().from(page).where(eq(page.id, pageId)).get();
      expect(row?.deletedAt).toBeInstanceOf(Date);
      const listed = await editor.client.json<Array<{ id: string }>>(
        await editor.client.get(`/api/pages/list?projectId=${projectId}`),
      );
      expect(listed.map((item) => item.id)).not.toContain(pageId);
    });

    it("refuses viewers with 403 'Cannot delete this page'", async () => {
      const pageId = await seedPage(harness, projectId);

      const response = await viewer.client.delete("/api/pages/delete", { pageId });

      expect(response.status).toBe(403);
      expect(await viewer.client.json(response)).toEqual({
        error: true,
        message: "Cannot delete this page",
      });
    });

    it("answers 404 for a page that is already deleted and 400 for a malformed id", async () => {
      const pageId = await seedPage(harness, projectId);
      await editor.client.delete("/api/pages/delete", { pageId });

      const again = await editor.client.delete("/api/pages/delete", { pageId });
      expect(again.status).toBe(404);

      const malformed = await owner.client.delete("/api/pages/delete", { pageId: "x" });
      expect(malformed.status).toBe(400);
    });
  });

  describe("POST /api/pages/duplicate", () => {
    it("copies nodes and settings under '<name> (copy)' or a custom name, returns 201", async () => {
      const pageId = await seedPage(harness, projectId, {
        name: "Hero",
        nodesJson: sampleNodes("Original"),
        settings: { canvas: { backgroundColor: "#123456" } },
      });

      const defaultName = await editor.client.post("/api/pages/duplicate", { pageId });
      expect(defaultName.status).toBe(201);
      const copy = await editor.client.json<{ id: string; name: string }>(defaultName);
      expect(copy.name).toBe("Hero (copy)");

      const named = await editor.client.post("/api/pages/duplicate", { pageId, name: "Custom" });
      const customCopy = await editor.client.json<{ id: string; name: string }>(named);
      expect(customCopy.name).toBe("Custom");

      const row = await getDb(harness.env).select().from(page).where(eq(page.id, copy.id)).get();
      expect(row).toMatchObject({
        projectId,
        nodesJson: sampleNodes("Original"),
        settings: { canvas: { backgroundColor: "#123456" } },
      });
    });

    it("refuses viewers with 403 'Cannot duplicate this page' and answers 404 for unknown pages", async () => {
      const pageId = await seedPage(harness, projectId);

      const denied = await viewer.client.post("/api/pages/duplicate", { pageId });
      expect(denied.status).toBe(403);
      expect(await viewer.client.json(denied)).toEqual({
        error: true,
        message: "Cannot duplicate this page",
      });

      const missing = await owner.client.post("/api/pages/duplicate", {
        pageId: "c000000000000000000000001",
      });
      expect(missing.status).toBe(404);
    });
  });
});
