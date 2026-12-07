import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { DAY_MS } from "@shared/constants/durations";
import { clientFor, seedProject, seedUser } from "../projects/fixtures";
import { createHarness, type Harness } from "../helpers/harness";
import { TestClient } from "../helpers/client";
import { seedAiUsage, setPlan } from "./helpers";

interface PlanBody {
  plan: string;
  limits: {
    projects: number | null;
    collaboratorsPerProject: number | null;
    aiRequestsPerDay: number;
  };
  usage: { projects: number; aiRequestsToday: number };
}

describe("GET /api/me/plan", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("requires a session", async () => {
    const anonymous = new TestClient(harness);
    const response = await anonymous.get("/api/me/plan");
    expect(response.status).toBe(401);
  });

  it("gives a new free user the default limits and zero usage", async () => {
    const userId = await seedUser(harness, "plan_free_new");
    const client = await clientFor(harness, userId);

    const response = await client.get("/api/me/plan");
    expect(response.status).toBe(200);
    expect(await client.json<PlanBody>(response)).toEqual({
      plan: "free",
      limits: { projects: 3, collaboratorsPerProject: 3, aiRequestsPerDay: 60 },
      usage: { projects: 0, aiRequestsToday: 0 },
    });
  });

  it("counts only the projects the user owns, not the ones they edit", async () => {
    const owner = await seedUser(harness, "plan_counts_owner");
    const other = await seedUser(harness, "plan_counts_other");
    await seedProject(harness, "Mine", [{ userId: owner, role: "owner" }]);
    await seedProject(harness, "Shared", [
      { userId: other, role: "owner" },
      { userId: owner, role: "editor" },
    ]);
    const client = await clientFor(harness, owner);

    const body = await client.json<PlanBody>(await client.get("/api/me/plan"));
    expect(body.usage.projects).toBe(1);
  });

  it("reports the pro limits and the AI requests of today only", async () => {
    const userId = await seedUser(harness, "plan_pro_user");
    await setPlan(harness, userId, "pro");
    const now = Date.now();
    await seedAiUsage(harness, { userId, createdAt: new Date(now - 60_000) });
    await seedAiUsage(harness, { userId, createdAt: new Date(now - 2 * DAY_MS) });
    const client = await clientFor(harness, userId);

    const body = await client.json<PlanBody>(await client.get("/api/me/plan"));
    expect(body.plan).toBe("pro");
    expect(body.limits).toEqual({
      projects: null,
      collaboratorsPerProject: 25,
      aiRequestsPerDay: 1000,
    });
    expect(body.usage.aiRequestsToday).toBe(1);
  });

  it("treats an unknown stored plan as free", async () => {
    const userId = await seedUser(harness, "plan_unknown_user");
    await setPlan(harness, userId, "enterprise");
    const client = await clientFor(harness, userId);

    const body = await client.json<PlanBody>(await client.get("/api/me/plan"));
    expect(body.plan).toBe("free");
    expect(body.limits.projects).toBe(3);
  });
});

describe("GET /api/me/plan with plan vars", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({
      PLAN_FREE_PROJECTS: "2",
      PLAN_FREE_COLLABORATORS: "5",
      PLAN_PRO_PROJECTS: "40",
      AI_DAILY_REQUESTS_FREE: "7",
    });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("uses the limits from the Worker vars", async () => {
    const userId = await seedUser(harness, "plan_vars_user");
    const client = await clientFor(harness, userId);

    const body = await client.json<PlanBody>(await client.get("/api/me/plan"));
    expect(body.limits).toEqual({ projects: 2, collaboratorsPerProject: 5, aiRequestsPerDay: 7 });
  });
});
