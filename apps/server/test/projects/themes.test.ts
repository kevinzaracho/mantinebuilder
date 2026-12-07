import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { project, theme } from "../../src/db/schema";
import { type Harness, createHarness } from "../helpers/harness";
import type { TestClient } from "../helpers/client";
import { clientFor, seedProject, seedTheme, seedUser } from "./fixtures";

interface ThemeListItem {
  id: string;
  name: string;
  updatedAt: string;
}

interface CurrentTheme {
  themeId: string;
  name: string;
  json: Record<string, unknown>;
}

describe("themes: create, list, edit and current theme", () => {
  let harness: Harness;
  let ownerId: string;
  let editorId: string;
  let viewerId: string;
  let outsiderId: string;
  let owner: TestClient;
  let editor: TestClient;
  let viewer: TestClient;
  let outsider: TestClient;
  let projectId: string;

  beforeAll(async () => {
    harness = await createHarness();
    ownerId = await seedUser(harness, "themeOwner");
    editorId = await seedUser(harness, "themeEditor");
    viewerId = await seedUser(harness, "themeViewer");
    outsiderId = await seedUser(harness, "themeOutsider");
    owner = await clientFor(harness, ownerId);
    editor = await clientFor(harness, editorId);
    viewer = await clientFor(harness, viewerId);
    outsider = await clientFor(harness, outsiderId);
    projectId = await seedProject(harness, "Design system", [
      { userId: ownerId, role: "owner" },
      { userId: editorId, role: "editor" },
      { userId: viewerId, role: "viewer" },
    ]);
  });

  afterAll(async () => {
    await harness.close();
  });

  describe("POST /api/projects/themes/new", () => {
    it("lets editors create a theme, and forbids viewers with 403 Requires editor role", async () => {
      const created = await editor.post("/api/projects/themes/new", {
        projectId,
        name: "Editor's",
      });
      expect(created.status).toBe(201);

      const response = await viewer.post("/api/projects/themes/new", { projectId, name: "Nope" });
      expect(response.status).toBe(403);
      expect(await viewer.json(response)).toEqual({
        error: true,
        message: "Requires editor role",
      });
    });

    it("creates a theme for the owner with the Mantine default when json is omitted", async () => {
      const response = await owner.post("/api/projects/themes/new", { projectId, name: "Default" });
      const body = await owner.json<{ id: string; name: string; isCurrentTheme: boolean }>(
        response,
      );

      expect(response.status).toBe(201);
      expect(body).toEqual({ id: body.id, name: "Default", isCurrentTheme: false });

      const stored = await getDb(harness.env)
        .select()
        .from(theme)
        .where(eq(theme.id, body.id))
        .get();
      expect(stored?.json["primaryColor"]).toBe("blue");
    });

    it("sets the new theme as current when setAsCurrentTheme is true", async () => {
      const response = await owner.post("/api/projects/themes/new", {
        projectId,
        name: "Brand",
        json: { primaryColor: "violet" },
        setAsCurrentTheme: true,
      });
      const body = await owner.json<{ id: string; isCurrentTheme: boolean }>(response);

      expect(body.isCurrentTheme).toBe(true);
      const row = await getDb(harness.env)
        .select()
        .from(project)
        .where(eq(project.id, projectId))
        .get();
      expect(row?.currentThemeId).toBe(body.id);
    });

    it("returns 400 for an invalid theme name", async () => {
      const response = await owner.post("/api/projects/themes/new", { projectId, name: "" });

      expect(response.status).toBe(400);
    });
  });

  describe("GET /api/projects/themes/list", () => {
    it("lists themes for members, newest updates first", async () => {
      const older = await seedTheme(harness, projectId, "Older", {}, new Date(Date.now() - 60_000));
      const newest = await seedTheme(
        harness,
        projectId,
        "Newest",
        {},
        new Date(Date.now() + 60_000),
      );

      const response = await viewer.get(`/api/projects/themes/list?projectId=${projectId}`);
      const list = await viewer.json<ThemeListItem[]>(response);

      expect(response.status).toBe(200);
      const ids = list.map((item) => item.id);
      expect(ids.indexOf(newest)).toBeLessThan(ids.indexOf(older));
      expect(list[0]?.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it("returns 404 Project not found to non-members", async () => {
      const response = await outsider.get(`/api/projects/themes/list?projectId=${projectId}`);

      expect(response.status).toBe(404);
      expect(await outsider.json(response)).toEqual({ error: true, message: "Project not found" });
    });

    it("hides soft-deleted themes", async () => {
      const gone = await seedTheme(harness, projectId, "Gone");
      await getDb(harness.env)
        .update(theme)
        .set({ deletedAt: new Date() })
        .where(eq(theme.id, gone));

      const list = await owner.json<ThemeListItem[]>(
        await owner.get(`/api/projects/themes/list?projectId=${projectId}`),
      );

      expect(list.map((item) => item.id)).not.toContain(gone);
    });
  });

  describe("/api/projects/themes/edit", () => {
    it("returns name and json to members and 404 to others", async () => {
      const themeId = await seedTheme(harness, projectId, "Readable", { primaryColor: "cyan" });

      const response = await viewer.get(`/api/projects/themes/edit?themeId=${themeId}`);
      expect(await viewer.json(response)).toEqual({
        name: "Readable",
        json: { primaryColor: "cyan" },
      });

      const hidden = await outsider.get(`/api/projects/themes/edit?themeId=${themeId}`);
      expect(hidden.status).toBe(404);
      expect(await outsider.json(hidden)).toEqual({ error: true, message: "Theme not found" });
    });

    it("lets editors update a theme; viewers and outsiders get 403", async () => {
      const themeId = await seedTheme(harness, projectId, "Guarded");

      const editorTry = await editor.put("/api/projects/themes/edit", { themeId, name: "Renamed" });
      expect(editorTry.status).toBe(200);

      const viewerTry = await viewer.put("/api/projects/themes/edit", { themeId, name: "Renamed" });
      expect(viewerTry.status).toBe(403);
      expect(await viewer.json(viewerTry)).toEqual({
        error: true,
        message: "You need edit access to update themes",
      });

      const outsiderTry = await outsider.put("/api/projects/themes/edit", {
        themeId,
        name: "Renamed",
      });
      expect(outsiderTry.status).toBe(403);
    });

    it("updates the name for owners and returns {id, name}", async () => {
      const themeId = await seedTheme(harness, projectId, "Before");

      const response = await owner.put("/api/projects/themes/edit", { themeId, name: "After" });

      expect(response.status).toBe(200);
      expect(await owner.json(response)).toEqual({ id: themeId, name: "After" });
    });

    it("rejects an update with neither name nor json (400)", async () => {
      const themeId = await seedTheme(harness, projectId, "Empty update");

      const response = await owner.put("/api/projects/themes/edit", { themeId });

      expect(response.status).toBe(400);
    });

    it("lets only owners delete a theme; editors get 403 and the theme stays", async () => {
      const themeId = await seedTheme(harness, projectId, "Keep");

      const editorTry = await editor.delete("/api/projects/themes/edit", { themeId });
      expect(editorTry.status).toBe(403);
      expect(await editor.json(editorTry)).toEqual({
        error: true,
        message: "Only project owners can delete themes",
      });

      const stored = await getDb(harness.env)
        .select()
        .from(theme)
        .where(eq(theme.id, themeId))
        .get();
      expect(stored?.deletedAt).toBeNull();
    });

    it("soft deletes a theme for its owner (204) and clears it as the current theme", async () => {
      const themeId = await seedTheme(harness, projectId, "Doomed");
      await owner.post("/api/projects/themes/current", { projectId, themeId });

      const response = await owner.delete("/api/projects/themes/edit", { themeId });

      expect(response.status).toBe(204);
      const stored = await getDb(harness.env)
        .select()
        .from(theme)
        .where(eq(theme.id, themeId))
        .get();
      expect(stored?.deletedAt).toBeInstanceOf(Date);

      const row = await getDb(harness.env)
        .select()
        .from(project)
        .where(eq(project.id, projectId))
        .get();
      expect(row?.currentThemeId).not.toBe(themeId);

      const again = await owner.get(`/api/projects/themes/edit?themeId=${themeId}`);
      expect(again.status).toBe(404);
    });
  });

  describe("/api/projects/themes/current", () => {
    it("returns null when no current theme is set, then the current theme with json", async () => {
      const fresh = await seedProject(harness, "Fresh", [{ userId: ownerId, role: "owner" }]);

      const none = await owner.get(`/api/projects/themes/current?projectId=${fresh}`);
      expect(none.status).toBe(200);
      expect(await none.json()).toBeNull();

      const themeId = await seedTheme(harness, fresh, "Current", { primaryColor: "lime" });
      await owner.post("/api/projects/themes/current", { projectId: fresh, themeId });

      const current = await owner.json<CurrentTheme>(
        await owner.get(`/api/projects/themes/current?projectId=${fresh}`),
      );
      expect(current).toEqual({ themeId, name: "Current", json: { primaryColor: "lime" } });
    });

    it("lets editors change the current theme but forbids viewers with 403", async () => {
      const themeId = await seedTheme(harness, projectId, "Editor pick");

      const editorSet = await editor.post("/api/projects/themes/current", { projectId, themeId });
      expect(editorSet.status).toBe(200);
      expect(await editor.json(editorSet)).toEqual({ success: true });

      const viewerSet = await viewer.post("/api/projects/themes/current", { projectId, themeId });
      expect(viewerSet.status).toBe(403);
      expect(await viewer.json(viewerSet)).toEqual({
        error: true,
        message: "You don't have permission to change the current theme",
      });
    });

    it("rejects a theme that belongs to another project with 404", async () => {
      const otherProject = await seedProject(harness, "Other", [
        { userId: ownerId, role: "owner" },
      ]);
      const foreignTheme = await seedTheme(harness, otherProject, "Foreign");

      const response = await owner.post("/api/projects/themes/current", {
        projectId,
        themeId: foreignTheme,
      });

      expect(response.status).toBe(404);
      expect(await owner.json(response)).toEqual({
        error: true,
        message: "Theme not found in this project",
      });
    });

    it("clears the current theme when themeId is null", async () => {
      const themeId = await seedTheme(harness, projectId, "Clear me");
      await owner.post("/api/projects/themes/current", { projectId, themeId });

      const response = await owner.post("/api/projects/themes/current", {
        projectId,
        themeId: null,
      });

      expect(await owner.json(response)).toEqual({ success: true });
      const row = await getDb(harness.env)
        .select()
        .from(project)
        .where(eq(project.id, projectId))
        .get();
      expect(row?.currentThemeId).toBeNull();
    });
  });
});
