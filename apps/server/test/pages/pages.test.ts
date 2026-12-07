import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { ProjectRole } from "@shared/roles";
import { getDb } from "../../src/db/client";
import { page, pageHistory } from "../../src/db/schema";
import { createHarness, type Harness } from "../helpers/harness";
import { TestClient } from "../helpers/client";
import { actor, sampleNodes, seedPage, seedProject } from "./fixtures";

type Actor = Awaited<ReturnType<typeof actor>>;

describe("page list, get, create and update", () => {
  let harness: Harness;
  let owner: Actor;
  let editor: Actor;
  let viewer: Actor;
  let outsider: Actor;
  let projectId: string;

  beforeAll(async () => {
    harness = await createHarness();
    owner = await actor(harness, "owner");
    editor = await actor(harness, "editor");
    viewer = await actor(harness, "viewer");
    outsider = await actor(harness, "outsider");
    projectId = await seedProject(harness, [
      { userId: owner.userId, role: ProjectRole.OWNER },
      { userId: editor.userId, role: ProjectRole.EDITOR },
      { userId: viewer.userId, role: ProjectRole.VIEWER },
    ]);
  });

  afterAll(async () => {
    await harness.close();
  });

  describe("GET /api/pages/list", () => {
    it("lists non-deleted pages of the project, most recently updated first", async () => {
      const older = await seedPage(harness, projectId, { name: "Older" });
      const newer = await seedPage(harness, projectId, { name: "Newer" });
      const deleted = await seedPage(harness, projectId, { name: "Gone" });
      const db = getDb(harness.env);
      await db
        .update(page)
        .set({ updatedAt: new Date(1_000) })
        .where(eq(page.id, older));
      await db
        .update(page)
        .set({ updatedAt: new Date(2_000) })
        .where(eq(page.id, newer));
      await db
        .update(page)
        .set({ deletedAt: new Date(3_000) })
        .where(eq(page.id, deleted));

      const response = await viewer.client.get(`/api/pages/list?projectId=${projectId}`);
      const body =
        await viewer.client.json<Array<{ id: string; name: string; updatedAt: string }>>(response);

      expect(response.status).toBe(200);
      expect(body.map((item) => item.id)).toEqual([newer, older]);
      expect(body[0]?.updatedAt).toBe(new Date(2_000).toISOString());
      expect(Object.keys(body[0] ?? {}).sort()).toEqual(["id", "name", "updatedAt"]);
    });

    it("answers 401 without a session and 401 'Project ID is required' without projectId", async () => {
      const anonymous = new TestClient(harness);

      expect((await anonymous.get(`/api/pages/list?projectId=${projectId}`)).status).toBe(401);

      const missing = await viewer.client.get("/api/pages/list");
      expect(missing.status).toBe(401);
      expect(await viewer.client.json(missing)).toEqual({
        error: true,
        message: "Project ID is required",
      });
    });

    it("answers 403 to a user who is not a member", async () => {
      const response = await outsider.client.get(`/api/pages/list?projectId=${projectId}`);

      expect(response.status).toBe(403);
      expect(await outsider.client.json(response)).toEqual({
        error: true,
        message: "Not a member of this project",
      });
    });
  });

  describe("GET /api/pages/get", () => {
    it("returns nodes, settings and updatedAt to any member, viewers included", async () => {
      const pageId = await seedPage(harness, projectId, {
        name: "Landing",
        settings: { canvas: { backgroundColor: "#fff" } },
      });

      const response = await viewer.client.get(`/api/pages/get?pageId=${pageId}`);
      const body = await viewer.client.json<Record<string, unknown>>(response);

      expect(response.status).toBe(200);
      expect(body).toMatchObject({
        id: pageId,
        name: "Landing",
        nodesJson: sampleNodes(),
        settings: { canvas: { backgroundColor: "#fff" } },
      });
      expect(typeof body["updatedAt"]).toBe("string");
    });

    it("answers 404 for a soft-deleted page and 403 for a non-member", async () => {
      const pageId = await seedPage(harness, projectId);
      await getDb(harness.env)
        .update(page)
        .set({ deletedAt: new Date() })
        .where(eq(page.id, pageId));

      expect((await viewer.client.get(`/api/pages/get?pageId=${pageId}`)).status).toBe(404);

      const other = await seedPage(harness, projectId);
      const denied = await outsider.client.get(`/api/pages/get?pageId=${other}`);
      expect(denied.status).toBe(403);
      expect(await outsider.client.json(denied)).toEqual({
        error: true,
        message: "Not a member of this project",
      });
    });

    it("answers 400 for a malformed pageId", async () => {
      const response = await viewer.client.get("/api/pages/get?pageId=nope");

      expect(response.status).toBe(400);
      expect(await viewer.client.json<{ message: string }>(response)).toMatchObject({
        error: true,
        message: "Invalid request data",
      });
    });
  });

  describe("POST /api/pages/new", () => {
    it("lets an editor create a blank page and returns 201 with id and name", async () => {
      const response = await editor.client.post("/api/pages/new", {
        projectId,
        name: "Blank",
      });
      const body = await editor.client.json<{ id: string; name: string }>(response);

      expect(response.status).toBe(201);
      expect(body.name).toBe("Blank");
      const row = await getDb(harness.env).select().from(page).where(eq(page.id, body.id)).get();
      expect(row?.nodesJson).toEqual([]);
      expect(row?.projectId).toBe(projectId);
    });

    it("stores provided nodesJson", async () => {
      const response = await owner.client.post("/api/pages/new", {
        projectId,
        name: "With nodes",
        nodesJson: sampleNodes("Seeded"),
      });
      const body = await owner.client.json<{ id: string }>(response);

      expect(response.status).toBe(201);
      const row = await getDb(harness.env).select().from(page).where(eq(page.id, body.id)).get();
      expect(row?.nodesJson).toEqual(sampleNodes("Seeded"));
    });

    it("refuses viewers with 403 'Requires editor role' and outsiders with 'Not a member'", async () => {
      const viewerTry = await viewer.client.post("/api/pages/new", { projectId, name: "No" });
      expect(viewerTry.status).toBe(403);
      expect(await viewer.client.json(viewerTry)).toEqual({
        error: true,
        message: "Requires editor role",
      });

      const outsiderTry = await outsider.client.post("/api/pages/new", { projectId, name: "No" });
      expect(outsiderTry.status).toBe(403);
    });

    it("answers 401 'Project ID is required' when the body has no projectId", async () => {
      const response = await editor.client.post("/api/pages/new", { name: "No project" });

      expect(response.status).toBe(401);
      expect(await editor.client.json(response)).toEqual({
        error: true,
        message: "Project ID is required",
      });
    });

    it("answers 400 for an invalid body", async () => {
      const response = await editor.client.post("/api/pages/new", { projectId, name: "" });
      const body = await editor.client.json<{ error: boolean; message: string; details: unknown }>(
        response,
      );

      expect(response.status).toBe(400);
      expect(body.message).toBe("Invalid request data");
      expect(body.details).toHaveProperty("name", "ZodError");
    });
  });

  describe("PUT /api/pages/update", () => {
    it("lets an editor rename a page without creating a history entry", async () => {
      const pageId = await seedPage(harness, projectId, { name: "Before" });

      const response = await editor.client.put("/api/pages/update", { pageId, name: "After" });
      const body = await editor.client.json<{ id: string; name: string; updatedAt: string }>(
        response,
      );

      expect(response.status).toBe(200);
      expect(body).toMatchObject({ id: pageId, name: "After" });
      const history = await getDb(harness.env)
        .select()
        .from(pageHistory)
        .where(eq(pageHistory.pageId, pageId))
        .all();
      expect(history).toHaveLength(0);
    });

    it("saves a history snapshot of the previous content when nodes change", async () => {
      const pageId = await seedPage(harness, projectId, { nodesJson: sampleNodes("old") });

      const response = await owner.client.put("/api/pages/update", {
        pageId,
        nodesJson: sampleNodes("new"),
      });
      expect(response.status).toBe(200);

      const history = await getDb(harness.env)
        .select()
        .from(pageHistory)
        .where(eq(pageHistory.pageId, pageId))
        .all();
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({ changeType: "update", nodesJson: sampleNodes("old") });
      const row = await getDb(harness.env).select().from(page).where(eq(page.id, pageId)).get();
      expect(row?.nodesJson).toEqual(sampleNodes("new"));
    });

    it("updates settings", async () => {
      const pageId = await seedPage(harness, projectId);

      const response = await editor.client.put("/api/pages/update", {
        pageId,
        settings: { canvas: { backgroundColor: "#000" } },
      });

      expect(response.status).toBe(200);
      const row = await getDb(harness.env).select().from(page).where(eq(page.id, pageId)).get();
      expect(row?.settings).toEqual({ canvas: { backgroundColor: "#000" } });
    });

    it("refuses viewers with 403 'Cannot edit this page'", async () => {
      const pageId = await seedPage(harness, projectId, { name: "Locked" });

      const response = await viewer.client.put("/api/pages/update", { pageId, name: "Hacked" });

      expect(response.status).toBe(403);
      expect(await viewer.client.json(response)).toEqual({
        error: true,
        message: "Cannot edit this page",
      });
    });

    it("answers 404 for an unknown page and 400 when nothing is sent to change", async () => {
      const missing = await editor.client.put("/api/pages/update", {
        pageId: "c000000000000000000000000",
        name: "Ghost",
      });
      expect(missing.status).toBe(404);
      expect(await editor.client.json(missing)).toEqual({ error: true, message: "Page not found" });

      const pageId = await seedPage(harness, projectId);
      const nothing = await editor.client.put("/api/pages/update", { pageId });
      expect(nothing.status).toBe(400);
    });
  });
});
