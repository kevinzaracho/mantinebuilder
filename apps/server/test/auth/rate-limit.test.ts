import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { signUpBody, newAccount } from "./flows";

describe("rate limiting with a denying Rate Limiting binding", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({
      RATE_LIMITER: { limit: async () => ({ success: false }) } as unknown as RateLimit,
      RATE_LIMITER_STANDARD: { limit: async () => ({ success: false }) } as unknown as RateLimit,
    });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("answers 429 with Retry-After on sign-in when the strict tier is exhausted", async () => {
    const client = new TestClient(harness);

    const response = await client.post("/api/auth/sign-in", {
      identifier: "someone@mantinebuilder.test",
      passwordKey: "A".repeat(43),
    });

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(response.headers.get("x-ratelimit-remaining")).toBe("0");
    expect(await client.json(response)).toEqual({
      error: true,
      message: "Too many requests. Please try again later.",
      retryAfterSeconds: 60,
    });
  });

  it("answers 429 on the standard tier for prelogin", async () => {
    const response = await new TestClient(harness).post("/api/auth/prelogin", {
      email: "a@mantinebuilder.test",
    });

    expect(response.status).toBe(429);
  });

  it("limits the easy sign-in use endpoint like sign-in", async () => {
    const response = await new TestClient(harness).post("/api/auth/check/easysignin/use", {
      username: "x",
    });

    expect(response.status).toBe(429);
  });
});

describe("rate limiting with the D1 counter tiers", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("answers 429 for sign-up after 20 attempts from one address", async () => {
    const ip = "10.77.0.1";
    const client = new TestClient(harness, ip);
    const body = await signUpBody(newAccount());

    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await client.post("/api/auth/sign-up", body);
      expect(response.status).not.toBe(429);
    }
    const limited = await client.post("/api/auth/sign-up", body);

    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await client.json(limited)).toMatchObject({
      error: true,
      retryAfterSeconds: expect.any(Number),
    });
  });

  it("answers 429 for password recovery after 20 requests from one address", async () => {
    const client = new TestClient(harness, "10.77.0.2");

    for (let attempt = 0; attempt < 20; attempt += 1) {
      await client.post("/api/auth/forgot-password", { identifier: "nobody@mantinebuilder.test" });
    }
    const limited = await client.post("/api/auth/forgot-password", {
      identifier: "nobody@mantinebuilder.test",
    });

    expect(limited.status).toBe(429);
  });

  it("keeps separate counters for different addresses", async () => {
    const fresh = new TestClient(harness, "10.77.0.3");

    const response = await fresh.post("/api/auth/forgot-password", {
      identifier: "nobody@mantinebuilder.test",
    });

    expect(response.status).toBe(200);
  });
});
