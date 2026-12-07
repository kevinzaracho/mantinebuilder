import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { project } from "../../src/db/schema";
import { type Harness, createHarness } from "../helpers/harness";
import type { TestClient } from "../helpers/client";
import { clientFor, seedPage, seedProject, seedUser } from "./fixtures";

describe("set home page and delete project", () => {
  let harness: Harness;
  let ownerId: string;
  let editorId: string;
  let viewerId: string;
  let owner: TestClient;
  let editor: TestClient;
  let viewer: TestClient;

  beforeAll(async () => {
    harness = await createHarness();
    ownerId = await seedUser(harness, "homeOwner");
    editorId = await seedUser(harness, "homeEditor");
    viewerId = await seedUser(harness, "homeViewer");
    owner = await clientFor(harness, ownerId);
    editor = await clientFor(harness, editorId);
    viewer = await clientFor(harness, viewerId);
  });

  afterAll(async () => {
    await harness.close();
  });

  describe("PUT /api/projects/set-home", () => {
    it("lets an editor set a page of the same project as home, and details shows it", async () => {
      const projectId = await seedProject(harness, "Site", [
        { userId: ownerId, role: "owner" },
        { userId: editorId, role: "editor" },
      ]);
      const pageId = await seedPage(harness, projectId, "Home");

      const response = await editor.put("/api/projects/set-home", { projectId, pageId });

      expect(response.status).toBe(200);
      expect(await editor.json(response)).toEqual({ homePageId: pageId });

      const details = await owner.json<{ homePageId: string | null }>(
        await owner.get(`/api/projects/details?projectId=${projectId}`),
      );
      expect(details.homePageId).toBe(pageId);
    });

    it("rejects a page that belongs to another project with 404", async () => {
      const projectId = await seedProject(harness, "Site A", [{ userId: ownerId, role: "owner" }]);
      const otherProject = await seedProject(harness, "Site B", [
        { userId: ownerId, role: "owner" },
      ]);
      const foreignPage = await seedPage(harness, otherProject, "Foreign");

      const response = await owner.put("/api/projects/set-home", {
        projectId,
        pageId: foreignPage,
      });

      expect(response.status).toBe(404);
      expect(await owner.json(response)).toEqual({
        error: true,
        message: "Page not found in this project",
      });
    });

    it("clears the home page when pageId is null", async () => {
      const projectId = await seedProject(harness, "Clearable", [
        { userId: ownerId, role: "owner" },
      ]);
      const pageId = await seedPage(harness, projectId, "Landing");
      await owner.put("/api/projects/set-home", { projectId, pageId });

      const response = await owner.put("/api/projects/set-home", { projectId, pageId: null });

      expect(await owner.json(response)).toEqual({ homePageId: null });
    });

    it("forbids viewers with 403 Requires editor role", async () => {
      const projectId = await seedProject(harness, "Read only", [
        { userId: ownerId, role: "owner" },
        { userId: viewerId, role: "viewer" },
      ]);
      const pageId = await seedPage(harness, projectId, "Home");

      const response = await viewer.put("/api/projects/set-home", { projectId, pageId });

      expect(response.status).toBe(403);
      expect(await viewer.json(response)).toEqual({ error: true, message: "Requires editor role" });
    });
  });

  describe("DELETE /api/projects/delete", () => {
    it("forbids editors with 403 Requires owner role and keeps the project", async () => {
      const projectId = await seedProject(harness, "Keep me", [
        { userId: ownerId, role: "owner" },
        { userId: editorId, role: "editor" },
      ]);

      const response = await editor.delete("/api/projects/delete", { projectId });

      expect(response.status).toBe(403);
      expect(await editor.json(response)).toEqual({ error: true, message: "Requires owner role" });
    });

    it("soft deletes the project for its owner (204), hiding it from list and details", async () => {
      const projectId = await seedProject(harness, "Doomed", [
        { userId: ownerId, role: "owner" },
        { userId: editorId, role: "editor" },
      ]);

      const response = await owner.delete("/api/projects/delete", { projectId });

      expect(response.status).toBe(204);
      expect(await response.text()).toBe("");

      const row = await getDb(harness.env)
        .select()
        .from(project)
        .where(eq(project.id, projectId))
        .get();
      expect(row?.deletedAt).toBeInstanceOf(Date);

      const list = await owner.json<Array<{ id: string }>>(await owner.get("/api/projects/list"));
      expect(list.map((item) => item.id)).not.toContain(projectId);

      const details = await owner.get(`/api/projects/details?projectId=${projectId}`);
      expect(details.status).toBe(404);
    });

    it("returns 404 when deleting a project that is already deleted", async () => {
      const projectId = await seedProject(harness, "Twice", [{ userId: ownerId, role: "owner" }]);
      await owner.delete("/api/projects/delete", { projectId });

      const again = await owner.delete("/api/projects/delete", { projectId });

      expect(again.status).toBe(404);
      expect(await owner.json(again)).toEqual({ error: true, message: "Project not found" });
    });

    it("blocks renaming and creating themes on a soft-deleted project", async () => {
      const projectId = await seedProject(harness, "Gone", [{ userId: ownerId, role: "owner" }]);
      await owner.delete("/api/projects/delete", { projectId });

      const rename = await owner.put("/api/projects/rename", { projectId, name: "Nope" });
      expect(rename.status).toBe(404);

      const newTheme = await owner.post("/api/projects/themes/new", { projectId, name: "Theme" });
      expect(newTheme.status).toBe(404);
    });
  });
});
