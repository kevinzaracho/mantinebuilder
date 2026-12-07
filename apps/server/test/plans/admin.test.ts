import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { DAY_MS } from "@shared/constants/durations";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { proWaitlist } from "../../src/db/schema";
import { TestClient } from "../helpers/client";
import { createHarness, type Harness } from "../helpers/harness";
import { seedAdmin, seedUser as seedAdminUser, signInAdmin } from "../admin/helpers";
import { seedAiUsage, setPlan } from "./helpers";

const ADMIN_PATHS = ["/api/admin/ai-usage", "/api/admin/plans", "/api/admin/waitlist"];

interface UsageBody {
  model: string;
  pricing: {
    pricesAsOf: string;
    perMillionTokens: { inputPerMTok: number; outputPerMTok: number } | null;
  };
  window: { days: number; from: string; to: string };
  totals: {
    requests: number;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number | null;
  };
  daily: Array<{
    date: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number | null;
  }>;
  topUsers: Array<{
    username: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number | null;
  }>;
}

/** Noon UTC today: every seeded row lands on a known UTC day, whatever the time the test runs. */
function todayNoonUtc(): number {
  const today = new Date();
  return Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 12);
}

const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

describe("plans and AI usage admin endpoints", () => {
  let harness: Harness;
  let admin: TestClient;
  let anonymous: TestClient;
  let ana: string;
  let bruno: string;
  const today = todayNoonUtc();

  beforeAll(async () => {
    harness = await createHarness();
    const root = await seedAdmin(harness, {
      email: "plans@mantinebuilder.test",
      username: "plans_admin",
    });
    admin = new TestClient(harness);
    await signInAdmin(admin, root.email, root.password);
    anonymous = new TestClient(harness);

    ana = await seedAdminUser(harness, {
      username: "ana_plans",
      email: "ana.plans@mantinebuilder.test",
    });
    bruno = await seedAdminUser(harness, {
      username: "bruno_plans",
      email: "bruno.plans@mantinebuilder.test",
    });
    await seedAdminUser(harness, {
      username: "gone_plans",
      email: "gone.plans@mantinebuilder.test",
      deleted: true,
    });
    await setPlan(harness, bruno, "pro");

    // Today: Ana x2 and Bruno x1. Two days ago: Ana x1. Forty days ago: Ana x1 (outside 30 days).
    await seedAiUsage(harness, {
      userId: ana,
      createdAt: new Date(today),
      inputTokens: 100,
      outputTokens: 10,
    });
    await seedAiUsage(harness, {
      userId: ana,
      createdAt: new Date(today),
      inputTokens: 100,
      outputTokens: 10,
    });
    await seedAiUsage(harness, { userId: bruno, createdAt: new Date(today), inputTokens: 1000 });
    await seedAiUsage(harness, {
      userId: ana,
      createdAt: new Date(today - 2 * DAY_MS),
      inputTokens: 500,
      outputTokens: 50,
    });
    await seedAiUsage(harness, {
      userId: ana,
      createdAt: new Date(today - 40 * DAY_MS),
      inputTokens: 999_999,
      outputTokens: 999_999,
    });

    await getDb(harness.env)
      .insert(proWaitlist)
      .values([
        {
          id: createId(),
          email: "old@example.com",
          source: "pricing",
          createdAt: new Date(today - 3 * DAY_MS),
        },
        {
          id: createId(),
          email: "mid@example.com",
          source: "landing",
          createdAt: new Date(today - 2 * DAY_MS),
          userId: bruno,
        },
        {
          id: createId(),
          email: "new@example.com",
          source: "unknown",
          createdAt: new Date(today - DAY_MS),
        },
      ]);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("requires an admin session on every endpoint", async () => {
    // The signed-in admin reaches the endpoints, anonymous callers do not.
    for (const path of ADMIN_PATHS) {
      expect((await admin.get(path)).status).toBe(200);
      expect((await anonymous.get(path)).status).toBe(401);
    }
  });

  it("sums requests and tokens per day with a zero-filled series and a cost estimate", async () => {
    const response = await admin.get("/api/admin/ai-usage?days=3");
    expect(response.status).toBe(200);
    const body = await admin.json<UsageBody>(response);

    expect(body.model).toBe("claude-opus-5-5");
    expect(body.pricing.perMillionTokens).toEqual({ inputPerMTok: 4, outputPerMTok: 20 });
    expect(body.window.days).toBe(3);

    // Days: two days ago (Ana), yesterday (nothing), today (Ana x2 and Bruno x1).
    expect(body.daily.map((row) => row.date)).toEqual([
      dayKey(today - 2 * DAY_MS),
      dayKey(today - DAY_MS),
      dayKey(today),
    ]);
    expect(body.daily.map((row) => row.requests)).toEqual([1, 0, 3]);
    expect(body.daily[1]).toMatchObject({
      requests: 0,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
    });

    expect(body.totals).toMatchObject({ requests: 4, inputTokens: 1700, outputTokens: 70 });
    // 1700 input at $4/MTok plus 70 output at $20/MTok.
    expect(body.totals.estimatedCostUsd).toBeCloseTo(0.0082, 6);
  });

  it("lists the top users by requests, with their own totals", async () => {
    const body = await admin.json<UsageBody>(await admin.get("/api/admin/ai-usage?days=3"));
    expect(body.topUsers.map((row) => row.username)).toEqual(["ana_plans", "bruno_plans"]);
    expect(body.topUsers[0]).toMatchObject({ requests: 3, inputTokens: 700, outputTokens: 70 });
    expect(body.topUsers[1]).toMatchObject({ requests: 1, inputTokens: 1000, outputTokens: 0 });
    expect(body.topUsers[1]?.estimatedCostUsd).toBeCloseTo(0.004, 6);
  });

  it("uses a 30-day window by default and clamps the days parameter", async () => {
    const defaults = await admin.json<UsageBody>(await admin.get("/api/admin/ai-usage"));
    expect(defaults.window.days).toBe(30);
    expect(defaults.daily).toHaveLength(30);
    // The row from 40 days ago is outside the window: 3 + 1 requests from Ana and Bruno, plus the
    // one from two days ago, is 4 in total.
    expect(defaults.totals.requests).toBe(4);

    const clamped = await admin.json<UsageBody>(await admin.get("/api/admin/ai-usage?days=900"));
    expect(clamped.window.days).toBe(90);
    expect(clamped.daily).toHaveLength(90);
  });

  it("covers only today with days=1", async () => {
    const body = await admin.json<UsageBody>(await admin.get("/api/admin/ai-usage?days=1"));
    expect(body.daily.map((row) => row.requests)).toEqual([3]);
    expect(body.totals.requests).toBe(3);
    expect(body.topUsers.map((row) => row.username)).toEqual(["ana_plans", "bruno_plans"]);
  });

  it("reports users per plan, their limits and the waitlist size", async () => {
    const response = await admin.get("/api/admin/plans");
    expect(response.status).toBe(200);
    const body = await admin.json<{
      totalUsers: number;
      waitlistCount: number;
      plans: Array<{
        plan: string;
        users: number;
        limits: { projects: number | null; aiRequestsPerDay: number };
      }>;
    }>(response);

    // The deleted account is not counted.
    expect(body.totalUsers).toBe(2);
    expect(body.waitlistCount).toBe(3);
    expect(body.plans.map((plan) => [plan.plan, plan.users])).toEqual([
      ["free", 1],
      ["pro", 1],
    ]);
    expect(body.plans[0]?.limits).toMatchObject({ projects: 3, aiRequestsPerDay: 60 });
    expect(body.plans[1]?.limits).toMatchObject({ projects: null, aiRequestsPerDay: 1000 });
  });

  it("pages the waitlist newest first with the joined user's name", async () => {
    const first = await admin.json<{
      items: Array<{ email: string; source: string; username: string | null }>;
      total: number;
      page: number;
      totalPages: number;
    }>(await admin.get("/api/admin/waitlist?pageSize=2"));

    expect(first.total).toBe(3);
    expect(first.totalPages).toBe(2);
    expect(first.items.map((item) => item.email)).toEqual(["new@example.com", "mid@example.com"]);
    expect(first.items[1]).toMatchObject({ source: "landing", username: "bruno_plans" });
    expect(first.items[0]?.username).toBeNull();

    const second = await admin.json<{ items: Array<{ email: string }> }>(
      await admin.get("/api/admin/waitlist?pageSize=2&page=2"),
    );
    expect(second.items.map((item) => item.email)).toEqual(["old@example.com"]);
  });
});
