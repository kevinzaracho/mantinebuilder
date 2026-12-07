import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { getDb } from "../../src/db/client";
import { errorLog, experienceReview } from "../../src/db/schema";
import { sha256Base64Url } from "../../src/lib/crypto";
import { COOKIE_NAMES } from "../../src/lib/cookies";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { signedInUser } from "./fixtures";

describe("POST /api/log/error", () => {
  let harness: Harness;
  let client: TestClient;

  beforeAll(async () => {
    harness = await createHarness();
    client = new TestClient(harness);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("stores an anonymous error with its source, level and url", async () => {
    const response = await client.post("/api/log/error", {
      message: "boom",
      source: "client",
      url: "https://app.mantinebuilder.test/projects",
      context: { component: "Canvas" },
    });

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ received: true });
    const rows = await getDb(harness.env)
      .select()
      .from(errorLog)
      .where(eq(errorLog.message, "boom"));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.level).toBe("error");
    expect(rows[0]?.userId).toBeNull();
    expect(rows[0]?.context).toEqual({ component: "Canvas" });
  });

  it("rejects an unknown source with the flattened zod details", async () => {
    const response = await client.post("/api/log/error", { message: "x", source: "mars" });

    expect(response.status).toBe(400);
    const body = await client.json<{ error: boolean; message: string; details: unknown }>(response);
    expect(body.error).toBe(true);
    expect(body.message).toBe("Invalid request");
    expect(body.details).toHaveProperty("fieldErrors");
  });

  it("rejects a body that is not JSON", async () => {
    const response = await harness.request("/api/log/error", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "10.0.0.9" },
      body: "{not json",
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: true, message: "Invalid JSON" });
  });

  it("counts repeated fingerprints instead of storing new rows", async () => {
    const payload = { message: "dedupe me", source: "client", fingerprint: "fp-dedupe-1" };
    await client.post("/api/log/error", payload);
    await client.post("/api/log/error", payload);
    await client.post("/api/log/error", payload);

    const rows = await getDb(harness.env)
      .select()
      .from(errorLog)
      .where(eq(errorLog.fingerprint, "fp-dedupe-1"));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.count).toBe(3);
  });

  it("stores the signed-in user id and a hash of the session, never the raw token", async () => {
    const signedIn = new TestClient(harness);
    const account = await signedInUser(harness, signedIn);
    const token = signedIn.cookie(COOKIE_NAMES.session);
    expect(token).toBeDefined();

    await signedIn.post("/api/log/error", { message: "with session", source: "auth" });

    const rows = await getDb(harness.env)
      .select()
      .from(errorLog)
      .where(eq(errorLog.message, "with session"));
    expect(rows[0]?.userId).toBe(account.id);
    expect(rows[0]?.sessionId).toBe(await sha256Base64Url(token ?? ""));
    expect(rows[0]?.sessionId).not.toBe(token);
  });

  it("still answers 200 when the session cookie matches no session", async () => {
    const stranger = new TestClient(harness);
    stranger.cookies.set(COOKIE_NAMES.session, "unknown-token");

    const response = await stranger.post("/api/log/error", {
      message: "stranger",
      source: "landing",
    });

    expect(response.status).toBe(200);
    expect(await stranger.json(response)).toEqual({ received: true });
  });
});

describe("POST /api/review", () => {
  let harness: Harness;
  let client: TestClient;

  beforeAll(async () => {
    harness = await createHarness();
    client = new TestClient(harness);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("stores a review without authentication", async () => {
    const response = await client.post("/api/review", { rating: "gold", comment: "great" });

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ success: true });
    const rows = await getDb(harness.env)
      .select()
      .from(experienceReview)
      .where(eq(experienceReview.rating, "gold"));
    expect(rows[0]?.comment).toBe("great");
  });

  it("rejects an unknown rating", async () => {
    const response = await client.post("/api/review", { rating: "amazing" });

    expect(response.status).toBe(400);
    expect(await client.json<{ message: string }>(response)).toMatchObject({
      message: "Invalid request",
    });
  });
});
