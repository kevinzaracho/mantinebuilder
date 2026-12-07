import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { getDb } from "../../src/db/client";
import { proWaitlist } from "../../src/db/schema";
import { TestClient } from "../helpers/client";
import { createHarness, type Harness } from "../helpers/harness";
import { clientFor, seedUser } from "../projects/fixtures";

async function rowsFor(harness: Harness, email: string) {
  return getDb(harness.env).select().from(proWaitlist).where(eq(proWaitlist.email, email));
}

describe("POST /api/plans/waitlist", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("stores an anonymous sign-up in lowercase with the default source", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/plans/waitlist", { email: "  Ana@Example.COM " });
    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ ok: true });

    const rows = await rowsFor(harness, "ana@example.com");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: null, source: "unknown" });
  });

  it("answers the same way for a repeated email and keeps one row", async () => {
    const client = new TestClient(harness);
    const first = await client.post("/api/plans/waitlist", { email: "repeat@example.com" });
    const second = await client.post("/api/plans/waitlist", { email: "REPEAT@example.com" });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await client.json(first)).toEqual(await client.json(second));
    expect(await rowsFor(harness, "repeat@example.com")).toHaveLength(1);
  });

  it("records the signed-in user and the screen that offered the waitlist", async () => {
    const userId = await seedUser(harness, "waitlist_member");
    const client = await clientFor(harness, userId);
    const response = await client.post("/api/plans/waitlist", {
      email: "member@example.com",
      source: "upgrade-dialog",
    });
    expect(response.status).toBe(200);

    const rows = await rowsFor(harness, "member@example.com");
    expect(rows[0]).toMatchObject({ userId, source: "upgrade-dialog" });
  });

  it("rejects an invalid email with a code", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/plans/waitlist", { email: "not-an-email" });
    expect(response.status).toBe(400);
    expect(await client.json(response)).toMatchObject({ error: true, code: "INVALID_EMAIL" });
  });

  it("rejects a missing body and a malformed source", async () => {
    const client = new TestClient(harness);
    const noEmail = await client.post("/api/plans/waitlist", { source: "pricing" });
    expect(noEmail.status).toBe(400);

    const badSource = await client.post("/api/plans/waitlist", {
      email: "source@example.com",
      source: "Has Spaces And Caps",
    });
    expect(badSource.status).toBe(400);
    expect(await rowsFor(harness, "source@example.com")).toHaveLength(0);
  });

  it("rejects a body that is not JSON", async () => {
    const response = await harness.request("/api/plans/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{oops",
    });
    expect(response.status).toBe(400);
  });
});
