import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { derivePasswordKey, generateSalt } from "@shared/auth/kdf";
import { getDb } from "../../src/db/client";
import { adminSession } from "../../src/db/schema";
import { TestClient } from "../helpers/client";
import { sha256Base64Url } from "../../src/lib/crypto";
import { TEST_PASSWORD, TEST_KDF_ITERATIONS } from "../helpers/accounts";
import { createHarness, allowAllRateLimiter, type Harness } from "../helpers/harness";
import { seedAdmin, signInAdmin } from "./helpers";

describe("admin prelogin and sign-in", () => {
  let harness: Harness;
  let verified: { email: string; password: string };

  beforeAll(async () => {
    harness = await createHarness();
    const admin = await seedAdmin(harness, {
      email: "verified@mantinebuilder.test",
      username: "verified_admin",
    });
    verified = { email: admin.email, password: admin.password };
    await seedAdmin(harness, {
      email: "unverified@mantinebuilder.test",
      username: "unverified_admin",
      verified: false,
    });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("returns the stored salt and iterations for an existing admin", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/admin/auth/prelogin", { email: verified.email });
    const body = await client.json<{ algorithm: string; iterations: number; salt: string }>(
      response,
    );

    expect(response.status).toBe(200);
    expect(body.algorithm).toBe("pbkdf2-sha256");
    expect(body.iterations).toBe(TEST_KDF_ITERATIONS);
    expect(body.salt).toHaveLength(22);
  });

  it("returns a deterministic fake salt with default iterations for an unknown admin", async () => {
    const client = new TestClient(harness);
    const first = await client.json<{ salt: string; iterations: number }>(
      await client.post("/api/admin/auth/prelogin", { email: "ghost@mantinebuilder.test" }),
    );
    const second = await client.json<{ salt: string; iterations: number }>(
      await client.post("/api/admin/auth/prelogin", { email: "ghost@mantinebuilder.test" }),
    );

    expect(first.salt).toHaveLength(22);
    expect(first.salt).toBe(second.salt);
    expect(first.iterations).toBe(600_000);
  });

  it("rejects a prelogin body without an email", async () => {
    const response = await new TestClient(harness).post("/api/admin/auth/prelogin", {});

    expect(response.status).toBe(400);
  });

  it("refuses sign-in for an unverified admin with 403 EMAIL_NOT_VERIFIED", async () => {
    const client = new TestClient(harness);
    const response = await signInAdmin(client, "unverified@mantinebuilder.test", TEST_PASSWORD);

    expect(response.status).toBe(403);
    expect(await client.json(response)).toEqual({
      error: true,
      code: "EMAIL_NOT_VERIFIED",
      message: "Please verify your email before signing in",
    });
    expect(client.cookie("admin_session")).toBeUndefined();
  });

  it("returns 401 for a wrong password key", async () => {
    const client = new TestClient(harness);
    const salt = generateSalt();
    const wrongKey = await derivePasswordKey("Wrong!123", salt, TEST_KDF_ITERATIONS);
    const response = await client.post("/api/admin/auth/sign-in", {
      email: verified.email,
      passwordKey: wrongKey,
    });

    expect(response.status).toBe(401);
    expect(await client.json(response)).toEqual({ error: true, message: "Invalid credentials" });
  });

  it("returns 401 for an unknown admin email", async () => {
    const client = new TestClient(harness);
    const response = await signInAdmin(client, "ghost@mantinebuilder.test", TEST_PASSWORD);

    expect(response.status).toBe(401);
  });

  it("signs in with the right key, sets the admin_session cookie and stores only its hash", async () => {
    const client = new TestClient(harness);
    const response = await signInAdmin(client, verified.email, verified.password);

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ success: true });
    expect(response.headers.get("set-cookie")).toContain("admin_session=");
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    const token = client.cookie("admin_session");
    expect(token).toBeTruthy();

    const rows = await getDb(harness.env).select().from(adminSession).all();
    expect(rows.map((row) => row.tokenHash)).toContain(await sha256Base64Url(token ?? ""));
    expect(rows.map((row) => row.tokenHash)).not.toContain(token);
  });
});

describe("admin session, check, logout and profile", () => {
  let harness: Harness;
  let email: string;
  let password: string;

  beforeAll(async () => {
    harness = await createHarness();
    const admin = await seedAdmin(harness);
    email = admin.email;
    password = admin.password;
  });

  afterAll(async () => {
    await harness.close();
  });

  it("answers check and session with 401 without a cookie", async () => {
    const client = new TestClient(harness);

    const check = await client.get("/api/admin/auth/check");
    expect(check.status).toBe(401);
    expect(await client.json(check)).toEqual({ error: true, message: "Unauthorized" });

    const session = await client.get("/api/admin/auth/session");
    expect(session.status).toBe(401);
  });

  it("returns the admin profile and the authenticated flag with a valid cookie", async () => {
    const client = new TestClient(harness);
    await signInAdmin(client, email, password);

    const check = await client.get("/api/admin/auth/check");
    expect(check.status).toBe(200);
    expect(await client.json(check)).toEqual({ authenticated: true });

    const session = await client.get("/api/admin/auth/session");
    expect(await client.json(session)).toEqual({ email, username: "root_admin" });
  });

  it("clears the cookie and deletes the session row on logout", async () => {
    const client = new TestClient(harness);
    await signInAdmin(client, email, password);
    const token = client.cookie("admin_session");

    const logout = await client.post("/api/admin/auth/logout");
    expect(logout.status).toBe(200);
    expect(await client.json(logout)).toEqual({ success: true });
    expect(logout.headers.get("set-cookie")).toMatch(/admin_session=;.*Max-Age=0/);
    expect(client.cookie("admin_session")).toBeUndefined();

    const rows = await getDb(harness.env).select().from(adminSession).all();
    expect(rows.map((row) => row.tokenHash)).not.toContain(await sha256Base64Url(token ?? ""));
    const replay = new TestClient(harness);
    replay.cookies.set("admin_session", token ?? "");
    expect((await replay.get("/api/admin/auth/check")).status).toBe(401);
  });
});

describe("admin rate limiting", () => {
  it("answers 429 on sign-in once the strict tier is exhausted", async () => {
    const limited: RateLimit = {
      limit: async () => ({ success: false }),
    } as unknown as RateLimit;
    const harness = await createHarness({
      RATE_LIMITER: limited,
      RATE_LIMITER_STANDARD: allowAllRateLimiter(),
    });
    try {
      await seedAdmin(harness);
      const client = new TestClient(harness);
      const response = await client.post("/api/admin/auth/sign-in", {
        email: "root@mantinebuilder.test",
        passwordKey: "a".repeat(43),
      });

      expect(response.status).toBe(429);
      expect(response.headers.get("retry-after")).toBe("60");
      expect(await client.json(response)).toMatchObject({ error: true, retryAfterSeconds: 60 });
    } finally {
      await harness.close();
    }
  });
});
