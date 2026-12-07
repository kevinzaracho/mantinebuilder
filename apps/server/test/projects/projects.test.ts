import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { project } from "../../src/db/schema";
import { type Harness, createHarness } from "../helpers/harness";
import { TestClient } from "../helpers/client";
import { clientFor, seedProject, seedUser } from "./fixtures";

interface ProjectListItem {
  id: string;
  name: string;
  yourRole: string;
  updatedAt: string;
  currentTheme: { id: string; name: string } | null;
}

interface ProjectDetails {
  projectId: string;
  name: string;
  yourRole: string;
  members: Array<{ username: string; role: string; avatarUrl?: string }>;
  currentTheme: { id: string; name: string } | null;
  homePageId: string | null;
}

describe("project list, create, details and rename", () => {
  let harness: Harness;
  let owner: TestClient;
  let stranger: TestClient;
  let ownerId: string;
  let strangerId: string;

  beforeAll(async () => {
    harness = await createHarness();
    ownerId = await seedUser(harness, "projOwner", { avatarFilename: "cavatar1.png" });
    strangerId = await seedUser(harness, "projStranger");
    owner = await clientFor(harness, ownerId);
    stranger = await clientFor(harness, strangerId);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("rejects requests without a session with 401 Unauthorized", async () => {
    const anonymous = new TestClient(harness);
    const response = await anonymous.post("/api/projects/new", { name: "x" });

    expect(response.status).toBe(401);
    expect(await anonymous.json(response)).toEqual({ error: true, message: "Unauthorized" });
  });

  it("returns 400 with details for an invalid project name", async () => {
    const response = await owner.post("/api/projects/new", { name: "" });
    const body = await owner.json<{ error: boolean; message: string; details: unknown }>(response);

    expect(response.status).toBe(400);
    expect(body.error).toBe(true);
    expect(body.message).toBe("Invalid request data");
    expect(body.details).toBeDefined();
  });

  it("creates a project with the caller as owner and returns 201 {id, name}", async () => {
    const response = await owner.post("/api/projects/new", { name: "Landing" });
    const body = await owner.json<{ id: string; name: string }>(response);

    expect(response.status).toBe(201);
    expect(body.name).toBe("Landing");
    expect(body.id).toMatch(/^c[0-9a-z]{24}$/);

    const row = await harness.env.DB.prepare(
      "SELECT role FROM ProjectUserMember WHERE projectId = ? AND userId = ?",
    )
      .bind(body.id, ownerId)
      .first<{ role: string }>();
    expect(row?.role).toBe("owner");
  });

  it("lists only projects the caller is a member of, newest first, with yourRole", async () => {
    const mine = await seedProject(harness, "Mine", [{ userId: strangerId, role: "viewer" }]);
    const response = await stranger.get("/api/projects/list");
    const list = await stranger.json<ProjectListItem[]>(response);

    expect(response.status).toBe(200);
    expect(list.map((item) => item.id)).toEqual([mine]);
    expect(list[0]?.yourRole).toBe("viewer");
    expect(list[0]?.currentTheme).toBeNull();
    expect(list[0]?.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const ownerList = await (await owner.get("/api/projects/list")).json();
    const names = (ownerList as ProjectListItem[]).map((item) => item.name);
    expect(names).toContain("Landing");
    expect(names).not.toContain("Mine");
  });

  it("returns details to members with other members, avatars and no own entry", async () => {
    const shared = await seedProject(harness, "Shared", [
      { userId: ownerId, role: "owner" },
      { userId: strangerId, role: "editor" },
    ]);
    const response = await owner.get(`/api/projects/details?projectId=${shared}`);
    const details = await owner.json<ProjectDetails>(response);

    expect(response.status).toBe(200);
    expect(details.projectId).toBe(shared);
    expect(details.name).toBe("Shared");
    expect(details.yourRole).toBe("owner");
    expect(details.members).toEqual([{ username: "projStranger", role: "editor" }]);
    expect(details.currentTheme).toBeNull();
    expect(details.homePageId).toBeNull();
  });

  it("includes avatarUrl for members who have an avatar", async () => {
    const shared = await seedProject(harness, "WithAvatar", [
      { userId: strangerId, role: "viewer" },
      { userId: ownerId, role: "owner" },
    ]);
    const details = await stranger.json<ProjectDetails>(
      await stranger.get(`/api/projects/details?projectId=${shared}`),
    );

    expect(details.yourRole).toBe("viewer");
    expect(details.members).toEqual([
      { username: "projOwner", role: "owner", avatarUrl: "/api/files/avatars/cavatar1.png" },
    ]);
  });

  it("returns 404 to non-members and 400 when projectId is missing", async () => {
    const shared = await seedProject(harness, "Private", [{ userId: ownerId, role: "owner" }]);

    const forbidden = await stranger.get(`/api/projects/details?projectId=${shared}`);
    expect(forbidden.status).toBe(404);
    expect(await stranger.json(forbidden)).toEqual({ error: true, message: "Project not found" });

    const missing = await owner.get("/api/projects/details");
    expect(missing.status).toBe(400);
  });

  it("renames a project for its owner and returns {id, name, updatedAt}", async () => {
    const id = await seedProject(harness, "Old name", [{ userId: ownerId, role: "owner" }]);
    const response = await owner.put("/api/projects/rename", { projectId: id, name: "New name" });
    const body = await owner.json<{ id: string; name: string; updatedAt: string }>(response);

    expect(response.status).toBe(200);
    expect(body.id).toBe(id);
    expect(body.name).toBe("New name");
    expect(body.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const stored = await getDb(harness.env).select().from(project).where(eq(project.id, id)).get();
    expect(stored?.name).toBe("New name");
  });

  it("returns 401 without a projectId in the body, and 400 for an invalid name", async () => {
    const id = await seedProject(harness, "Guarded", [{ userId: ownerId, role: "owner" }]);

    const noId = await owner.put("/api/projects/rename", { name: "x" });
    expect(noId.status).toBe(401);
    expect(await owner.json(noId)).toEqual({ error: true, message: "Project ID is required" });

    const badName = await owner.put("/api/projects/rename", { projectId: id, name: "" });
    expect(badName.status).toBe(400);
  });

  it("returns 403 when renaming a project the caller is not a member of", async () => {
    const response = await owner.put("/api/projects/rename", {
      projectId: "cnonexistentproject0000000",
      name: "Ghost",
    });

    expect(response.status).toBe(403);
    expect(await owner.json(response)).toEqual({
      error: true,
      message: "Not a member of this project",
    });
  });
});
