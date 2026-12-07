import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { DAY_MS } from "@shared/constants/durations";
import { TestClient } from "../helpers/client";
import { createHarness, type Harness } from "../helpers/harness";
import {
  addMember,
  seedAdmin,
  seedErrorLog,
  seedPage,
  seedProject,
  seedReview,
  seedSession,
  seedTheme,
  seedUser,
  signInAdmin,
} from "./helpers";

interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const PROTECTED = [
  "/api/admin/dashboard",
  "/api/admin/users",
  "/api/admin/users/anyid",
  "/api/admin/projects",
  "/api/admin/projects/anyid",
  "/api/admin/sessions",
  "/api/admin/errors",
  "/api/admin/reviews",
];

describe("admin read endpoints", () => {
  let harness: Harness;
  let admin: TestClient;
  let ana: string;
  let bruno: string;
  let ghost: string;
  let alpha: string;
  let beta: string;
  let gamma: string;
  let theme: string;
  let anaSession: string;

  beforeAll(async () => {
    harness = await createHarness();
    const root = await seedAdmin(harness, {
      email: "data@mantinebuilder.test",
      username: "data_admin",
    });
    admin = new TestClient(harness);
    expect((await signInAdmin(admin, root.email, root.password)).status).toBe(200);

    const now = Date.now();
    ana = await seedUser(harness, {
      username: "ana_user",
      email: "ana@mantinebuilder.test",
      avatarFilename: "a1.png",
    });
    bruno = await seedUser(harness, { username: "bruno_user", email: "bruno@mantinebuilder.test" });
    ghost = await seedUser(harness, {
      username: "ghost_user",
      email: "ghost@mantinebuilder.test",
      deleted: true,
    });

    alpha = await seedProject(harness, {
      name: "Alpha",
      createdAt: new Date(now - 60_000),
      updatedAt: new Date(now - 60_000),
    });
    beta = await seedProject(harness, { name: "Beta" });
    gamma = await seedProject(harness, { name: "Gamma", deleted: true });

    await addMember(harness, { userId: ana, projectId: alpha, role: "owner" });
    await addMember(harness, { userId: bruno, projectId: alpha, role: "editor" });
    await addMember(harness, { userId: ghost, projectId: alpha, role: "editor", deleted: true });
    await addMember(harness, { userId: bruno, projectId: beta, role: "owner" });
    await addMember(harness, { userId: ana, projectId: gamma, role: "owner" });

    theme = await seedTheme(harness, { projectId: alpha, name: "Light" });
    await seedTheme(harness, { projectId: alpha, name: "Old", deleted: true });
    await seedPage(harness, { projectId: alpha, name: "Home" });
    await seedPage(harness, { projectId: alpha, name: "Trash", deleted: true });

    anaSession = await seedSession(harness, { userId: ana, expiresAt: new Date(now + DAY_MS) });
    await seedSession(harness, { userId: bruno, expiresAt: new Date(now - DAY_MS) });

    await seedErrorLog(harness, { message: "boom", source: "client" });
    await seedErrorLog(harness, { message: "slow", source: "client", level: "warn" });
    await seedErrorLog(harness, { message: "auth fail", source: "auth" });
    await seedReview(harness, { rating: "gold", comment: "great" });
    await seedReview(harness, { rating: "meh" });
    await seedReview(harness, { rating: "happy" });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("requires an admin session on every read endpoint", async () => {
    const anonymous = new TestClient(harness);
    for (const path of PROTECTED) {
      const response = await anonymous.get(path);
      expect(response.status, path).toBe(401);
      expect(await anonymous.json(response), path).toEqual({
        error: true,
        message: "Unauthorized",
      });
    }
  });

  it("returns dashboard totals, active sessions and signups for the last 30 days", async () => {
    const response = await admin.get("/api/admin/dashboard");
    const today = new Date().toISOString().slice(0, 10);

    expect(response.status).toBe(200);
    expect(await admin.json(response)).toEqual({
      totalUsers: 2,
      totalProjects: 2,
      totalThemes: 1,
      totalPages: 1,
      activeSessionsCount: 1,
      recentSignups: [{ date: today, count: 2 }],
    });
  });

  it("lists users with project counts and excludes soft-deleted users", async () => {
    const body = await admin.json<Paged<Record<string, unknown>>>(
      await admin.get("/api/admin/users"),
    );
    const byName = Object.fromEntries(body.items.map((item) => [item["username"], item]));

    expect(body.total).toBe(2);
    expect(body.page).toBe(1);
    expect(body.pageSize).toBe(20);
    expect(body.totalPages).toBe(1);
    expect(byName["ghost_user"]).toBeUndefined();
    expect(byName["ana_user"]).toMatchObject({
      id: ana,
      email: "ana@mantinebuilder.test",
      avatarUrl: "/api/files/avatars/a1.png",
      projectCount: 1,
    });
    expect(typeof byName["ana_user"]?.["createdAt"]).toBe("string");
    expect(byName["bruno_user"]).toMatchObject({ projectCount: 2, avatarUrl: null });
  });

  it("searches users case-insensitively and paginates", async () => {
    const found = await admin.json<Paged<{ username: string }>>(
      await admin.get("/api/admin/users?search=ANA"),
    );
    expect(found.total).toBe(1);
    expect(found.items[0]?.username).toBe("ana_user");

    const none = await admin.json<Paged<unknown>>(await admin.get("/api/admin/users?search=zzz"));
    expect(none.total).toBe(0);

    const page = await admin.json<Paged<unknown>>(
      await admin.get("/api/admin/users?pageSize=1&page=2"),
    );
    expect(page.items).toHaveLength(1);
    expect(page.totalPages).toBe(2);
  });

  it("returns user detail with active projects, avatar URL and session count", async () => {
    const response = await admin.get(`/api/admin/users/${ana}`);
    const body = await admin.json<Record<string, unknown>>(response);

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      id: ana,
      username: "ana_user",
      avatarUrl: "/api/files/avatars/a1.png",
      locale: "es",
      sessionCount: 1,
    });
    expect(body["projects"]).toEqual([
      expect.objectContaining({ id: alpha, name: "Alpha", role: "owner" }),
    ]);
  });

  it("returns 404 for a soft-deleted or unknown user", async () => {
    const deleted = await admin.get(`/api/admin/users/${ghost}`);
    expect(deleted.status).toBe(404);
    expect(await admin.json(deleted)).toEqual({ error: true, message: "User not found" });

    expect((await admin.get("/api/admin/users/cnotexistent000000000000")).status).toBe(404);
  });

  it("lists projects ordered by recent update with owner and counts", async () => {
    const body = await admin.json<Paged<Record<string, unknown>>>(
      await admin.get("/api/admin/projects"),
    );

    expect(body.total).toBe(2);
    expect(body.items.map((item) => item["name"])).toEqual(["Beta", "Alpha"]);
    expect(body.items[1]).toMatchObject({
      name: "Alpha",
      ownerUsername: "ana_user",
      memberCount: 2,
      themeCount: 1,
      pageCount: 1,
    });
    expect(body.items[0]).toMatchObject({ ownerUsername: "bruno_user", memberCount: 1 });
  });

  it("searches projects by name", async () => {
    const body = await admin.json<Paged<{ name: string }>>(
      await admin.get("/api/admin/projects?search=alp"),
    );

    expect(body.total).toBe(1);
    expect(body.items[0]?.name).toBe("Alpha");
  });

  it("returns project detail with members, themes and pages, and 404 when deleted", async () => {
    const response = await admin.get(`/api/admin/projects/${alpha}`);
    const body = await admin.json<Record<string, unknown>>(response);

    expect(response.status).toBe(200);
    expect(body["name"]).toBe("Alpha");
    expect(body["members"]).toHaveLength(2);
    expect(body["members"]).toEqual(
      expect.arrayContaining([expect.objectContaining({ username: "ana_user", role: "owner" })]),
    );
    expect(body["themes"]).toEqual([expect.objectContaining({ id: theme, name: "Light" })]);
    expect(body["pages"]).toEqual([expect.objectContaining({ name: "Home" })]);

    const gone = await admin.get(`/api/admin/projects/${gamma}`);
    expect(gone.status).toBe(404);
    expect(await admin.json(gone)).toEqual({ error: true, message: "Project not found" });
  });

  it("lists only unexpired user sessions with the owner's identity", async () => {
    const body = await admin.json<Paged<Record<string, unknown>>>(
      await admin.get("/api/admin/sessions"),
    );

    expect(body.total).toBe(1);
    expect(body.items[0]).toMatchObject({
      id: anaSession,
      username: "ana_user",
      email: "ana@mantinebuilder.test",
    });
    expect(typeof body.items[0]?.["expiresAt"]).toBe("string");
  });

  it("filters error logs by source and level and paginates", async () => {
    const all = await admin.json<Paged<Record<string, unknown>>>(
      await admin.get("/api/admin/errors"),
    );
    expect(all.total).toBe(3);
    expect(Object.keys(all.items[0] ?? {}).sort()).toEqual(
      [
        "createdAt",
        "fingerprint",
        "id",
        "level",
        "message",
        "source",
        "stack",
        "url",
        "userAgent",
      ].sort(),
    );

    const client = await admin.json<Paged<unknown>>(
      await admin.get("/api/admin/errors?source=client"),
    );
    expect(client.total).toBe(2);

    const warn = await admin.json<Paged<unknown>>(await admin.get("/api/admin/errors?level=warn"));
    expect(warn.total).toBe(1);

    const second = await admin.json<Paged<unknown>>(
      await admin.get("/api/admin/errors?pageSize=2&page=2"),
    );
    expect(second.items).toHaveLength(1);
    expect(second.totalPages).toBe(2);
  });

  it("lists experience reviews with pagination", async () => {
    const body = await admin.json<Paged<Record<string, unknown>>>(
      await admin.get("/api/admin/reviews?pageSize=2"),
    );

    expect(body.total).toBe(3);
    expect(body.items).toHaveLength(2);
    expect(body.totalPages).toBe(2);
    expect(Object.keys(body.items[0] ?? {}).sort()).toEqual(
      ["comment", "createdAt", "id", "rating", "userAgent", "userId"].sort(),
    );
  });
});
