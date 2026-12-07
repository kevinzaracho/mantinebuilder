import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { loginKey, signInAs, signUpAndConfirm } from "./flows";

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

interface SessionItem {
  id: string;
  deviceModel: string;
  browser: string;
  os: string;
  thisDevice: boolean;
}

describe("sessions list and revoke", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  async function listSessions(client: TestClient) {
    const response = await client.get("/api/auth/sessions");
    return {
      status: response.status,
      body: await client.json<{ sessions: SessionItem[]; easySignIns: unknown[] }>(response),
    };
  }

  it("lists the user's sessions and marks the current device", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const phone = new TestClient(harness);
    const passwordKey = await loginKey(phone, account.email, account.password);
    await phone.send("POST", "/api/auth/sign-in", {
      body: { identifier: account.email, passwordKey },
      headers: { "user-agent": IPHONE_UA },
    });

    const { status, body } = await listSessions(owner);

    expect(status).toBe(200);
    expect(body.sessions).toHaveLength(2);
    expect(body.sessions.filter((item) => item.thisDevice)).toHaveLength(1);
    const phoneRow = body.sessions.find((item) => !item.thisDevice);
    expect(phoneRow).toMatchObject({ deviceModel: "iPhone", browser: "Safari", os: "iOS" });
    expect(body.easySignIns).toEqual([]);
  });

  it("revokes another session, which then fails its check", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const other = new TestClient(harness);
    await signInAs(other, account);
    const { body } = await listSessions(owner);
    const target = body.sessions.find((item) => !item.thisDevice);

    const response = await owner.post("/api/auth/sessions/revoke", { sessionId: target?.id });

    expect(response.status).toBe(200);
    expect(await owner.json(response)).toEqual({
      success: true,
      message: "Session revoked successfully",
    });
    expect((await other.get("/api/auth/check")).status).toBe(401);
    expect((await owner.get("/api/auth/check")).status).toBe(200);
  });

  it("refuses to revoke the session that is making the request", async () => {
    const owner = new TestClient(harness);
    await signUpAndConfirm(owner);
    const { body } = await listSessions(owner);
    const current = body.sessions.find((item) => item.thisDevice);

    const response = await owner.post("/api/auth/sessions/revoke", { sessionId: current?.id });

    expect(response.status).toBe(400);
    expect(await owner.json(response)).toEqual({
      error: true,
      message: "Cannot revoke current session. Use logout instead.",
    });
  });

  it("answers 404 for an unknown session id", async () => {
    const owner = new TestClient(harness);
    await signUpAndConfirm(owner);

    const response = await owner.post("/api/auth/sessions/revoke", {
      sessionId: "cnotarealsessionid123",
    });

    expect(response.status).toBe(404);
    expect(await owner.json(response)).toEqual({ error: true, message: "Session not found" });
  });

  it("refuses to revoke a session that belongs to another user", async () => {
    const first = new TestClient(harness);
    await signUpAndConfirm(first);
    const second = new TestClient(harness);
    await signUpAndConfirm(second);
    const { body } = await listSessions(first);
    const foreign = await listSessions(second);
    const secondCurrent = foreign.body.sessions.find((item) => item.thisDevice);

    const response = await first.post("/api/auth/sessions/revoke", {
      sessionId: secondCurrent?.id,
    });

    expect(response.status).toBe(401);
    expect(await first.json(response)).toEqual({
      error: true,
      message: "You can only revoke your own sessions",
    });
    expect(body.sessions.length).toBeGreaterThan(0);
  });

  it("validates the revoke body and requires a session", async () => {
    const owner = new TestClient(harness);
    await signUpAndConfirm(owner);

    const invalid = await owner.post("/api/auth/sessions/revoke", { sessionId: "not-a-cuid!" });
    expect(invalid.status).toBe(400);

    const anonymous = await new TestClient(harness).post("/api/auth/sessions/revoke", {
      sessionId: "cabc",
    });
    expect(anonymous.status).toBe(401);
    expect((await new TestClient(harness).get("/api/auth/sessions")).status).toBe(401);
  });
});
