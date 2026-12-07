import { and, count, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { getDb } from "../../src/db/client";
import { project, projectUserMember } from "../../src/db/schema";
import { TestClient } from "../helpers/client";
import { createHarness, type Harness } from "../helpers/harness";
import { clientFor, seedProject, seedUser } from "../projects/fixtures";
import { setPlan } from "./helpers";

interface LimitBody {
  error: true;
  code: string;
  message: string;
  details: { plan: string; limit: number; used: number };
}

/** Projects with an owner membership for `userId` (live rows only). */
async function ownedCount(harness: Harness, userId: string): Promise<number> {
  const [row] = await getDb(harness.env)
    .select({ value: count() })
    .from(projectUserMember)
    .innerJoin(project, eq(project.id, projectUserMember.projectId))
    .where(
      and(
        eq(projectUserMember.userId, userId),
        eq(projectUserMember.role, "owner"),
        isNull(projectUserMember.deletedAt),
        isNull(project.deletedAt),
      ),
    );
  return row?.value ?? 0;
}

describe("PLAN_LIMIT_PROJECTS on project creation", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({ PLAN_FREE_PROJECTS: "3" });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("lets a free user create projects up to the limit, then refuses with a code", async () => {
    const userId = await seedUser(harness, "limit_free_owner");
    const client = await clientFor(harness, userId);

    for (const name of ["One", "Two", "Three"]) {
      const created = await client.post("/api/projects/new", { name });
      expect(created.status).toBe(201);
    }

    const refused = await client.post("/api/projects/new", { name: "Four" });
    expect(refused.status).toBe(403);
    const body = await client.json<LimitBody>(refused);
    expect(body).toMatchObject({
      error: true,
      code: "PLAN_LIMIT_PROJECTS",
      details: { plan: "free", limit: 3, used: 3 },
    });
    expect(body.message).toContain("3 projects");

    // The refused request wrote nothing.
    expect(await ownedCount(harness, userId)).toBe(3);
  });

  it("does not count projects the user only edits or has deleted", async () => {
    const userId = await seedUser(harness, "limit_membership_user");
    const someoneElse = await seedUser(harness, "limit_membership_other");
    for (const name of ["Shared A", "Shared B", "Shared C", "Shared D"]) {
      await seedProject(harness, name, [
        { userId: someoneElse, role: "owner" },
        { userId, role: "editor" },
      ]);
    }
    const client = await clientFor(harness, userId);

    const first = await client.post("/api/projects/new", { name: "Own" });
    expect(first.status).toBe(201);
    const created = (await client.json<{ id: string }>(first)).id;

    // Deleting an owned project frees a slot again.
    expect((await client.delete("/api/projects/delete", { projectId: created })).status).toBe(204);
    expect(await ownedCount(harness, userId)).toBe(0);

    for (const name of ["Again 1", "Again 2", "Again 3"]) {
      expect((await client.post("/api/projects/new", { name })).status).toBe(201);
    }
    expect((await client.post("/api/projects/new", { name: "Over" })).status).toBe(403);
  });

  it("never limits a pro user with unlimited projects", async () => {
    const userId = await seedUser(harness, "limit_pro_owner");
    await setPlan(harness, userId, "pro");
    const client = await clientFor(harness, userId);

    for (let index = 1; index <= 5; index += 1) {
      const response = await client.post("/api/projects/new", { name: `Pro ${index}` });
      expect(response.status).toBe(201);
    }
    expect(await ownedCount(harness, userId)).toBe(5);
  });

  it("keeps the validation error ahead of the limit check", async () => {
    const userId = await seedUser(harness, "limit_invalid_body");
    const client = await clientFor(harness, userId);
    for (const name of ["A", "B", "C"]) {
      await client.post("/api/projects/new", { name });
    }

    const invalid = await client.post("/api/projects/new", { name: "" });
    expect(invalid.status).toBe(400);
  });

  it("refuses an anonymous request before any plan check", async () => {
    const anonymous = new TestClient(harness);
    const response = await anonymous.post("/api/projects/new", { name: "Nope" });
    expect(response.status).toBe(401);
  });
});

describe("PLAN_LIMIT_PROJECTS with a limit var", () => {
  it("reads the free limit from PLAN_FREE_PROJECTS", async () => {
    const harness = await createHarness({ PLAN_FREE_PROJECTS: "1" });
    try {
      const userId = await seedUser(harness, "limit_var_user");
      const client = await clientFor(harness, userId);
      expect((await client.post("/api/projects/new", { name: "Only" })).status).toBe(201);
      const refused = await client.post("/api/projects/new", { name: "Second" });
      expect(refused.status).toBe(403);
      expect((await client.json<LimitBody>(refused)).details.limit).toBe(1);
    } finally {
      await harness.close();
    }
  });
});
