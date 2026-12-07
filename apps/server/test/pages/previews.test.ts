import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { ProjectRole } from "@shared/roles";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { pagePreview, project, theme } from "../../src/db/schema";
import { TestClient } from "../helpers/client";
import { createHarness, type Harness } from "../helpers/harness";
import { actor, sampleNodes, seedPage, seedPreview, seedProject } from "./fixtures";

type Actor = Awaited<ReturnType<typeof actor>>;

const PAST = new Date(Date.now() - 60_000);
const FUTURE = new Date(Date.now() + 3_600_000);

interface PreviewSummary {
  id: string;
  pageName: string;
  createdAt: string;
  expiresAt: string | null;
  isPublic: boolean;
}

describe("preview create", () => {
  let harness: Harness;
  let owner: Actor;
  let outsider: Actor;
  let projectId: string;

  beforeAll(async () => {
    harness = await createHarness();
    owner = await actor(harness, "powner");
    outsider = await actor(harness, "poutsider");
    projectId = await seedProject(harness, [{ userId: owner.userId, role: ProjectRole.OWNER }]);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("snapshots a page with the project's current theme and returns 201 with the summary", async () => {
    const db = getDb(harness.env);
    const themeId = createId();
    await db.insert(theme).values({
      id: themeId,
      name: "Brand",
      projectId,
      json: { primaryColor: "violet" },
    });
    await db.update(project).set({ currentThemeId: themeId }).where(eq(project.id, projectId));
    const pageId = await seedPage(harness, projectId, {
      name: "Pricing",
      nodesJson: sampleNodes("price"),
      settings: { canvas: { backgroundColor: "#eee" } },
    });

    const response = await owner.client.post("/api/preview/create", { pageId, isPublic: true });
    const summary = await owner.client.json<PreviewSummary>(response);

    expect(response.status).toBe(201);
    expect(summary).toMatchObject({ pageName: "Pricing", isPublic: true, expiresAt: null });
    expect(Object.keys(summary).sort()).toEqual([
      "createdAt",
      "expiresAt",
      "id",
      "isPublic",
      "pageName",
    ]);
    const row = await db.select().from(pagePreview).where(eq(pagePreview.id, summary.id)).get();
    expect(row).toMatchObject({
      sourcePageId: pageId,
      sourceProjectId: projectId,
      createdById: owner.userId,
      nodesJson: sampleNodes("price"),
      settings: { canvas: { backgroundColor: "#eee" } },
      themeJson: { primaryColor: "violet" },
    });
  });

  it("creates a preview with an expiry in the past, which then answers 410 on read", async () => {
    const pageId = await seedPage(harness, projectId);

    const response = await owner.client.post("/api/preview/create", {
      pageId,
      expiresAt: PAST.toISOString(),
    });
    expect(response.status).toBe(201);
    const { id } = await owner.client.json<PreviewSummary>(response);

    const read = await new TestClient(harness).get(`/api/preview/get?previewId=${id}`);
    expect(read.status).toBe(410);
    expect(await read.json()).toEqual({ error: true, message: "This preview has expired" });
  });

  it("creates a private preview that anonymous readers cannot open", async () => {
    const pageId = await seedPage(harness, projectId);

    const response = await owner.client.post("/api/preview/create", { pageId, isPublic: false });
    const { id, isPublic } = await owner.client.json<PreviewSummary>(response);
    expect(response.status).toBe(201);
    expect(isPublic).toBe(false);

    const read = await new TestClient(harness).get(`/api/preview/get?previewId=${id}`);
    expect(read.status).toBe(403);
    expect(await read.json()).toEqual({ error: true, message: "This preview is private" });
  });

  it("answers 404 for an unknown page and 403 'Access denied' for a non-member", async () => {
    const pageId = await seedPage(harness, projectId);

    const denied = await outsider.client.post("/api/preview/create", { pageId });
    expect(denied.status).toBe(403);
    expect(await outsider.client.json(denied)).toEqual({ error: true, message: "Access denied" });

    const missing = await owner.client.post("/api/preview/create", {
      pageId: "c000000000000000000000002",
    });
    expect(missing.status).toBe(404);
  });

  it("creates a preview from provided nodes, and checks membership of sourceProjectId", async () => {
    const created = await owner.client.post("/api/preview/create", {
      nodesJson: sampleNodes("unsaved"),
      pageName: "Draft",
      sourceProjectId: projectId,
      themeJson: { radius: "md" },
    });
    expect(created.status).toBe(201);
    expect(await owner.client.json<PreviewSummary>(created)).toMatchObject({ pageName: "Draft" });

    const other = await seedProject(harness, [
      { userId: outsider.userId, role: ProjectRole.OWNER },
    ]);
    const denied = await owner.client.post("/api/preview/create", {
      nodesJson: sampleNodes("x"),
      pageName: "Nope",
      sourceProjectId: other,
    });
    expect(denied.status).toBe(403);
    expect(await owner.client.json(denied)).toEqual({
      error: true,
      message: "Access denied to source project",
    });
  });

  it("answers 400 for an unrecognised body and 500 when a source page id does not exist", async () => {
    const invalid = await owner.client.post("/api/preview/create", { something: true });
    expect(invalid.status).toBe(400);
    expect(await owner.client.json(invalid)).toMatchObject({
      error: true,
      message: "Invalid request data",
    });

    const dangling = await owner.client.post("/api/preview/create", {
      nodesJson: sampleNodes("x"),
      pageName: "Dangling",
      sourcePageId: "c000000000000000000000003",
    });
    expect(dangling.status).toBe(500);
    expect(await owner.client.json(dangling)).toEqual({
      error: true,
      message: "Unable to create preview",
    });
  });
});

describe("preview read, list, update and delete", () => {
  let harness: Harness;
  let owner: Actor;
  let editor: Actor;
  let outsider: Actor;
  let projectId: string;

  beforeAll(async () => {
    harness = await createHarness();
    owner = await actor(harness, "qowner");
    editor = await actor(harness, "qeditor");
    outsider = await actor(harness, "qoutsider");
    projectId = await seedProject(harness, [
      { userId: owner.userId, role: ProjectRole.OWNER },
      { userId: editor.userId, role: ProjectRole.EDITOR },
    ]);
  });

  afterAll(async () => {
    await harness.close();
  });

  describe("GET /api/preview/get", () => {
    it("is public and increments viewCount, returning the count from before this view", async () => {
      const id = await seedPreview(harness, { createdById: owner.userId, pageName: "Public" });
      const anonymous = new TestClient(harness);

      const first = await anonymous.get(`/api/preview/get?previewId=${id}`);
      expect(first.status).toBe(200);
      const body = await anonymous.json<Record<string, unknown>>(first);
      expect(body).toMatchObject({ id, pageName: "Public", viewCount: 0, isPublic: true });
      expect(body["nodesJson"]).toEqual(sampleNodes("preview"));

      const second = await anonymous.get(`/api/preview/get?previewId=${id}`);
      expect(await anonymous.json(second)).toMatchObject({ viewCount: 1 });

      const row = await getDb(harness.env)
        .select()
        .from(pagePreview)
        .where(eq(pagePreview.id, id))
        .get();
      expect(row?.viewCount).toBe(2);
    });

    it("answers 400 for a missing previewId and 404 for an unknown one", async () => {
      const anonymous = new TestClient(harness);
      expect((await anonymous.get("/api/preview/get")).status).toBe(400);
      const unknown = await anonymous.get("/api/preview/get?previewId=c000000000000000000000004");
      expect(unknown.status).toBe(404);
      expect(await unknown.json()).toEqual({ error: true, message: "Preview not found" });
    });
  });

  describe("GET /api/preview/list", () => {
    it("lists my previews newest first and paginates with nextCursor", async () => {
      const mine = await actor(harness, "qmine");
      const base = Date.now() - 10 * 60_000;
      const older = await seedPreview(harness, {
        createdById: mine.userId,
        createdAt: new Date(base),
        pageName: "1",
      });
      const middle = await seedPreview(harness, {
        createdById: mine.userId,
        createdAt: new Date(base + 1000),
        pageName: "2",
      });
      const newest = await seedPreview(harness, {
        createdById: mine.userId,
        createdAt: new Date(base + 2000),
        pageName: "3",
      });
      await seedPreview(harness, { createdById: owner.userId, pageName: "not mine" });

      const first = await mine.client.get("/api/preview/list?mine=true&limit=2");
      const firstBody = await mine.client.json<{
        items: Array<{ id: string }>;
        nextCursor: string | null;
      }>(first);
      expect(first.status).toBe(200);
      expect(firstBody.items.map((item) => item.id)).toEqual([newest, middle]);
      expect(firstBody.nextCursor).toBe(middle);

      const second = await mine.client.get(`/api/preview/list?mine=true&limit=2&cursor=${middle}`);
      const secondBody = await mine.client.json<{
        items: Array<{ id: string }>;
        nextCursor: string | null;
      }>(second);
      expect(secondBody.items.map((item) => item.id)).toEqual([older]);
      expect(secondBody.nextCursor).toBeNull();
    });

    it("lists previews of a page for members, 403 for outsiders, 404 for unknown pages", async () => {
      const pageId = await seedPage(harness, projectId);
      await seedPreview(harness, {
        createdById: editor.userId,
        sourcePageId: pageId,
        pageName: "of page",
      });

      const member = await editor.client.get(`/api/preview/list?pageId=${pageId}`);
      const body = await editor.client.json<{
        items: Array<{ sourcePageId: string; viewCount: number }>;
      }>(member);
      expect(member.status).toBe(200);
      expect(body.items).toHaveLength(1);
      expect(body.items[0]).toMatchObject({ sourcePageId: pageId, viewCount: 0 });

      const denied = await outsider.client.get(`/api/preview/list?pageId=${pageId}`);
      expect(denied.status).toBe(403);
      expect(await outsider.client.json(denied)).toEqual({ error: true, message: "Access denied" });

      const missing = await editor.client.get("/api/preview/list?pageId=c000000000000000000000005");
      expect(missing.status).toBe(404);
    });
  });

  describe("PATCH /api/preview/update", () => {
    it("lets the creator change visibility and expiry, and clear the expiry with null", async () => {
      const id = await seedPreview(harness, { createdById: owner.userId, expiresAt: FUTURE });

      const response = await owner.client.patch("/api/preview/update", {
        previewId: id,
        isPublic: false,
        expiresAt: null,
      });
      expect(response.status).toBe(200);
      expect(await owner.client.json(response)).toMatchObject({
        id,
        isPublic: false,
        expiresAt: null,
      });
    });

    it("refuses non-creators, requires at least one field, and answers 404 for unknown previews", async () => {
      const id = await seedPreview(harness, { createdById: owner.userId });

      const notCreator = await editor.client.patch("/api/preview/update", {
        previewId: id,
        isPublic: false,
      });
      expect(notCreator.status).toBe(403);
      expect(await editor.client.json(notCreator)).toEqual({
        error: true,
        message: "Access denied - only the creator can update this preview",
      });

      const nothing = await owner.client.patch("/api/preview/update", { previewId: id });
      expect(nothing.status).toBe(400);
      expect(await owner.client.json(nothing)).toEqual({
        error: true,
        message: "No fields to update",
      });

      const missing = await owner.client.patch("/api/preview/update", {
        previewId: "c000000000000000000000006",
        isPublic: true,
      });
      expect(missing.status).toBe(404);
    });
  });

  describe("DELETE /api/preview/delete", () => {
    it("lets the creator delete a preview, others get 403, unknown ids 404", async () => {
      const id = await seedPreview(harness, { createdById: owner.userId });

      const denied = await editor.client.delete("/api/preview/delete", { previewId: id });
      expect(denied.status).toBe(403);
      expect(await editor.client.json(denied)).toEqual({
        error: true,
        message: "Access denied - only the creator can delete this preview",
      });

      const deleted = await owner.client.delete("/api/preview/delete", { previewId: id });
      expect(deleted.status).toBe(200);
      expect(await owner.client.json(deleted)).toEqual({
        success: true,
        message: "Preview deleted",
      });
      const row = await getDb(harness.env)
        .select()
        .from(pagePreview)
        .where(eq(pagePreview.id, id))
        .get();
      expect(row).toBeUndefined();

      const missing = await owner.client.delete("/api/preview/delete", { previewId: id });
      expect(missing.status).toBe(404);
    });
  });
});
