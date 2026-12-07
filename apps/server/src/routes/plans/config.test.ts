import { describe, expect, it } from "vite-plus/test";
import {
  PLAN_FREE,
  PLAN_PRO,
  parseLimit,
  planOf,
  projectLimitReached,
  readPlanLimits,
} from "./config";

describe("planOf", () => {
  it("keeps pro and treats every other stored value as free", () => {
    expect(planOf("pro")).toBe(PLAN_PRO);
    expect(planOf("free")).toBe(PLAN_FREE);
    expect(planOf("enterprise")).toBe(PLAN_FREE);
    expect(planOf("")).toBe(PLAN_FREE);
    expect(planOf(null)).toBe(PLAN_FREE);
    expect(planOf(undefined)).toBe(PLAN_FREE);
  });
});

describe("parseLimit", () => {
  it("returns the fallback for blank or invalid values", () => {
    expect(parseLimit(undefined, 3)).toBe(3);
    expect(parseLimit("", 3)).toBe(3);
    expect(parseLimit("   ", 3)).toBe(3);
    expect(parseLimit("many", 3)).toBe(3);
    expect(parseLimit("-2", 3)).toBe(3);
    expect(parseLimit("0", 3)).toBe(3);
    expect(parseLimit("2.5", 3)).toBe(3);
  });

  it("reads positive integers and treats unlimited as no limit", () => {
    expect(parseLimit("7", 3)).toBe(7);
    expect(parseLimit(" 12 ", 3)).toBe(12);
    expect(parseLimit("unlimited", 3)).toBeNull();
    expect(parseLimit("Unlimited", 3)).toBeNull();
    expect(parseLimit("unlimited", null)).toBeNull();
  });
});

describe("readPlanLimits", () => {
  it("uses the documented defaults when no var is set", () => {
    expect(readPlanLimits({})).toEqual({
      free: { projects: 3, collaboratorsPerProject: 3, aiRequestsPerDay: 60 },
      pro: { projects: null, collaboratorsPerProject: 25, aiRequestsPerDay: 1000 },
    });
  });

  it("reads the plan vars and the AI request vars", () => {
    expect(
      readPlanLimits({
        PLAN_FREE_PROJECTS: "2",
        PLAN_FREE_COLLABORATORS: "5",
        PLAN_PRO_PROJECTS: "40",
        PLAN_PRO_COLLABORATORS: "unlimited",
        AI_DAILY_REQUESTS_FREE: "10",
        AI_DAILY_REQUESTS_PRO: "500",
      }),
    ).toEqual({
      free: { projects: 2, collaboratorsPerProject: 5, aiRequestsPerDay: 10 },
      pro: { projects: 40, collaboratorsPerProject: null, aiRequestsPerDay: 500 },
    });
  });
});

describe("projectLimitReached", () => {
  it("is reached at the limit and not below it", () => {
    expect(projectLimitReached(2, 3)).toBe(false);
    expect(projectLimitReached(3, 3)).toBe(true);
    expect(projectLimitReached(4, 3)).toBe(true);
  });

  it("never reaches an unlimited plan", () => {
    expect(projectLimitReached(10_000, null)).toBe(false);
  });
});
