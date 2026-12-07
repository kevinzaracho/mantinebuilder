import { and, count, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { getDb } from "../../src/db/client";
import { project, projectUserMember } from "../../src/db/schema";
import { createHarness, type Harness } from "../helpers/harness";
import { clientFor, seedUser } from "../projects/fixtures";

/** Projects the user owns, live rows only: what the plan limit counts. */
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

describe("PLAN_LIMIT_PROJECTS when creations race", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({ PLAN_FREE_PROJECTS: "3" });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("never leaves a free user above the limit, however many creations arrive at once", async () => {
    const userId = await seedUser(harness, "race_free_owner");
    const client = await clientFor(harness, userId);
    // Two projects already: one slot is left.
    expect((await client.post("/api/projects/new", { name: "First" })).status).toBe(201);
    expect((await client.post("/api/projects/new", { name: "Second" })).status).toBe(201);

    const responses = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        client.post("/api/projects/new", { name: `Racing ${index}` }),
      ),
    );

    const statuses = responses.map((response) => response.status);
    expect(statuses.every((status) => status === 201 || status === 403)).toBe(true);
    const created = statuses.filter((status) => status === 201).length;
    // Only one of the racing creations can keep the last slot: the others are refused or removed.
    expect(created).toBeLessThanOrEqual(1);
    expect(await ownedCount(harness, userId)).toBe(2 + created);
    expect(await ownedCount(harness, userId)).toBeLessThanOrEqual(3);
  });

  it("answers a refused racing creation with the same PLAN_LIMIT_PROJECTS body", async () => {
    const userId = await seedUser(harness, "race_body_owner");
    const client = await clientFor(harness, userId);
    for (const name of ["A", "B", "C"]) {
      expect((await client.post("/api/projects/new", { name })).status).toBe(201);
    }

    const responses = await Promise.all([
      client.post("/api/projects/new", { name: "D" }),
      client.post("/api/projects/new", { name: "E" }),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(403);
      const body = await client.json<{ code: string; details: { plan: string; limit: number } }>(
        response,
      );
      expect(body).toMatchObject({
        code: "PLAN_LIMIT_PROJECTS",
        details: { plan: "free", limit: 3 },
      });
    }
    expect(await ownedCount(harness, userId)).toBe(3);
  });
});
