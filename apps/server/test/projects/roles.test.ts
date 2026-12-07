import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { type Harness, createHarness } from "../helpers/harness";
import type { TestClient } from "../helpers/client";
import {
  clientFor,
  seedPage,
  seedProject,
  seedTheme,
  seedThemeHistory,
  seedUser,
} from "./fixtures";

/**
 * Role matrix for every mutating project and theme route: viewer and editor are refused where
 * the Node server refused them, owner is allowed, and non-members get the body-check 403.
 */
describe("role checks on mutating project and theme routes", () => {
  let harness: Harness;
  let owner: TestClient;
  let editor: TestClient;
  let viewer: TestClient;
  let stranger: TestClient;
  let projectId: string;
  let themeId: string;
  let pageId: string;
  let historyId: string;

  beforeAll(async () => {
    harness = await createHarness();
    const ownerId = await seedUser(harness, "roleOwner");
    const editorId = await seedUser(harness, "roleEditor");
    const viewerId = await seedUser(harness, "roleViewer");
    const strangerId = await seedUser(harness, "roleStranger");
    owner = await clientFor(harness, ownerId);
    editor = await clientFor(harness, editorId);
    viewer = await clientFor(harness, viewerId);
    stranger = await clientFor(harness, strangerId);
    projectId = await seedProject(harness, "Matrix", [
      { userId: ownerId, role: "owner" },
      { userId: editorId, role: "editor" },
      { userId: viewerId, role: "viewer" },
    ]);
    themeId = await seedTheme(harness, projectId, "Matrix theme");
    pageId = await seedPage(harness, projectId, "Matrix page");
    historyId = await seedThemeHistory(harness, themeId, Date.now() - 60 * 60_000, { a: 1 });
  });

  afterAll(async () => {
    await harness.close();
  });

  async function expectRefused(
    client: TestClient,
    run: () => Promise<Response>,
    message: string,
  ): Promise<void> {
    const response = await run();
    expect(response.status).toBe(403);
    expect(await client.json(response)).toEqual({ error: true, message });
  }

  it("PUT /api/projects/rename: only the owner may rename", async () => {
    const rename = (client: TestClient) => () =>
      client.put("/api/projects/rename", { projectId, name: "Renamed" });

    await expectRefused(viewer, rename(viewer), "Requires owner role");
    await expectRefused(editor, rename(editor), "Requires owner role");
    await expectRefused(stranger, rename(stranger), "Not a member of this project");

    const ok = await owner.put("/api/projects/rename", { projectId, name: "Renamed" });
    expect(ok.status).toBe(200);
  });

  it("PUT /api/projects/set-home: editors and owners may set it, viewers may not", async () => {
    const setHome = (client: TestClient) => () =>
      client.put("/api/projects/set-home", { projectId, pageId });

    await expectRefused(viewer, setHome(viewer), "Requires editor role");
    await expectRefused(stranger, setHome(stranger), "Not a member of this project");

    expect((await editor.put("/api/projects/set-home", { projectId, pageId })).status).toBe(200);
    expect((await owner.put("/api/projects/set-home", { projectId, pageId })).status).toBe(200);
  });

  it("DELETE /api/projects/delete: owner only, editors and viewers get 403", async () => {
    const remove = (client: TestClient) => () =>
      client.delete("/api/projects/delete", { projectId });

    await expectRefused(viewer, remove(viewer), "Requires owner role");
    await expectRefused(editor, remove(editor), "Requires owner role");
  });

  it("POST /api/projects/themes/new: editors and owners may create themes, viewers may not", async () => {
    const create = (client: TestClient) => () =>
      client.post("/api/projects/themes/new", { projectId, name: "Nope" });

    await expectRefused(viewer, create(viewer), "Requires editor role");
    await expectRefused(stranger, create(stranger), "Not a member of this project");
    expect(
      (await editor.post("/api/projects/themes/new", { projectId, name: "Editor's" })).status,
    ).toBe(201);
    expect(
      (await owner.post("/api/projects/themes/new", { projectId, name: "Owner's" })).status,
    ).toBe(201);
  });

  it("PUT /api/projects/themes/edit: editors and owners may update, viewers and strangers get 403", async () => {
    const update = (client: TestClient) => () =>
      client.put("/api/projects/themes/edit", { themeId, name: "Edited" });
    const refusal = "You need edit access to update themes";

    await expectRefused(viewer, update(viewer), refusal);
    await expectRefused(stranger, update(stranger), refusal);

    const byEditor = await editor.put("/api/projects/themes/edit", { themeId, name: "By editor" });
    expect(byEditor.status).toBe(200);
    const ok = await owner.put("/api/projects/themes/edit", { themeId, name: "Edited" });
    expect(ok.status).toBe(200);
  });

  it("DELETE /api/projects/themes/edit: only owners may delete, others get 403", async () => {
    const remove = (client: TestClient) => () =>
      client.delete("/api/projects/themes/edit", { themeId });

    await expectRefused(viewer, remove(viewer), "Only project owners can delete themes");
    await expectRefused(editor, remove(editor), "Only project owners can delete themes");
  });

  it("POST /api/projects/themes/current: editors and owners may change it, viewers and strangers may not", async () => {
    const setCurrent = (client: TestClient) => () =>
      client.post("/api/projects/themes/current", { projectId, themeId });
    const refusal = "You don't have permission to change the current theme";

    await expectRefused(viewer, setCurrent(viewer), refusal);
    await expectRefused(stranger, setCurrent(stranger), refusal);

    expect((await editor.post("/api/projects/themes/current", { projectId, themeId })).status).toBe(
      200,
    );
    expect((await owner.post("/api/projects/themes/current", { projectId, themeId })).status).toBe(
      200,
    );
  });

  it("POST /api/projects/themes/history/restore: editors and owners may restore, viewers may not", async () => {
    const restore = (client: TestClient) => () =>
      client.post("/api/projects/themes/history/restore", { themeId, historyId });

    await expectRefused(viewer, restore(viewer), "You need edit access to restore themes");
    await expectRefused(stranger, restore(stranger), "You need edit access to restore themes");

    expect(
      (await editor.post("/api/projects/themes/history/restore", { themeId, historyId })).status,
    ).toBe(200);
    expect(
      (await owner.post("/api/projects/themes/history/restore", { themeId, historyId })).status,
    ).toBe(200);
  });

  it("answers 401 Project ID is required when a body-scoped route has no projectId", async () => {
    const response = await owner.put("/api/projects/set-home", { pageId });

    expect(response.status).toBe(401);
    expect(await owner.json(response)).toEqual({ error: true, message: "Project ID is required" });
  });
});
