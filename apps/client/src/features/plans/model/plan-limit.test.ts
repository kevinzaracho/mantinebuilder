import { describe, expect, it } from "vite-plus/test";
import { ApiClientError } from "@lib/api/api-client";
import { planLimitFromError } from "./plan-limit";

describe("planLimitFromError", () => {
  it("reads a project limit refusal from an ApiClientError and its details", () => {
    const error = new ApiClientError(
      "limit",
      403,
      { plan: "free", limit: 3, used: 3 },
      "PLAN_LIMIT_PROJECTS",
    );
    expect(planLimitFromError(error)).toEqual({
      code: "PLAN_LIMIT_PROJECTS",
      plan: "free",
      limit: 3,
      used: 3,
      resetAt: null,
    });
  });

  it("reads an AI quota refusal that carries the reset time at the top level", () => {
    const failure = {
      status: 429,
      code: "AI_QUOTA_EXCEEDED",
      message: null,
      resetAt: "2026-10-29T00:00:00.000Z",
    };
    expect(planLimitFromError(failure)).toEqual({
      code: "AI_QUOTA_EXCEEDED",
      plan: null,
      limit: null,
      used: null,
      resetAt: "2026-10-29T00:00:00.000Z",
    });
  });

  it("accepts any PLAN_LIMIT_ code, not only the ones shipped today", () => {
    const error = new ApiClientError("limit", 403, undefined, "PLAN_LIMIT_COLLABORATORS");
    expect(planLimitFromError(error)?.code).toBe("PLAN_LIMIT_COLLABORATORS");
  });

  it("ignores other errors, including ones without a code", () => {
    expect(planLimitFromError(new ApiClientError("nope", 500, undefined, "INTERNAL"))).toBeNull();
    expect(planLimitFromError(new ApiClientError("nope", 403))).toBeNull();
    expect(planLimitFromError(new Error("network down"))).toBeNull();
    expect(planLimitFromError("PLAN_LIMIT_PROJECTS")).toBeNull();
    expect(planLimitFromError(null)).toBeNull();
    expect(planLimitFromError(undefined)).toBeNull();
  });

  it("drops numbers and plans that are not the expected type", () => {
    const error = new ApiClientError(
      "limit",
      403,
      { plan: "enterprise", limit: "3", used: NaN },
      "PLAN_LIMIT_PROJECTS",
    );
    expect(planLimitFromError(error)).toMatchObject({ plan: null, limit: null, used: null });
  });
});
