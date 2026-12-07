import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { type Harness, createHarness } from "./helpers/harness";
import { TestClient } from "./helpers/client";

describe("test harness and platform basics", () => {
  let harness: Harness;
  let client: TestClient;

  beforeAll(async () => {
    harness = await createHarness();
    client = new TestClient(harness);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("applies every migration to a fresh D1 database", async () => {
    const rows = await harness.env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    ).all<{ name: string }>();
    const tables = new Set(rows.results.map((row) => row.name));

    for (const table of [
      "User",
      "Session",
      "Project",
      "Theme",
      "Page",
      "PagePreview",
      "DevEmail",
      "AdminUser",
    ]) {
      expect(tables.has(table)).toBe(true);
    }
  });

  it("answers the health check", async () => {
    const response = await client.get("/api/health");

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ status: "ok" });
  });

  it("returns 404 text for unknown routes", async () => {
    const response = await client.get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not Found");
  });

  it("answers CORS preflight for an allowed origin with credentials and max age", async () => {
    const response = await client.send("OPTIONS", "/api/auth/sign-in", {
      headers: {
        origin: "https://auth.mantinebuilder.test:5201",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe(
      "https://auth.mantinebuilder.test:5201",
    );
    expect(response.headers.get("access-control-allow-credentials")).toBe("true");
    expect(response.headers.get("access-control-allow-methods")).toContain("POST");
    expect(response.headers.get("access-control-max-age")).toBe("86400");
    expect(response.headers.get("access-control-allow-headers")).toBe("content-type");
    expect(response.headers.get("vary")).toContain("Origin");
  });

  it("omits the allow-origin header for an origin that is not allowlisted", async () => {
    const response = await client.get("/api/health", { origin: "https://evil.example" });

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("leaves WebSocket upgrades to the room route instead of adding CORS headers", async () => {
    // A 101 from the room's Durable Object must not be rewritten; workerd rejects the extra
    // headers ("invalid HTTP header parsed"), which broke every browser connection.
    const response = await client.get("/api/health", {
      origin: "https://app.mantinebuilder.test:5200",
      upgrade: "websocket",
    });

    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("lists captured emails for an address when not in production", async () => {
    const response = await client.get("/api/dev/emails?to=nobody@mantinebuilder.test");

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual([]);
  });
});

describe("dev emails in production", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({ ENVIRONMENT: "production" });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("returns 404 so the capture endpoint does not exist in production", async () => {
    const response = await new TestClient(harness).get("/api/dev/emails?to=a@b.test");

    expect(response.status).toBe(404);
  });
});
