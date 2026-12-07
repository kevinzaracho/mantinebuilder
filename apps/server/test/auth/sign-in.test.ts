import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { derivePasswordKey } from "@shared/auth/kdf";
import { createId } from "../../src/db/ids";
import { TestClient } from "../helpers/client";
import { codeSentTo, passwordFields } from "../helpers/accounts";
import { type Harness, createHarness } from "../helpers/harness";
import { execute, loginKey, newAccount, signInAs, signUpAndConfirm, signUpBody } from "./flows";

describe("sign-in, session check and sign-out", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("signs in by email with the derived key and sets the session cookie", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const client = new TestClient(harness);

    const response = await signInAs(client, account);

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ success: true });
    expect(client.cookie("session")).toBeTruthy();
    expect((await client.get("/api/auth/check")).status).toBe(200);
  });

  it("signs in by username", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const client = new TestClient(harness);
    const passwordKey = await loginKey(client, account.username, account.password);

    const response = await client.post("/api/auth/sign-in", {
      identifier: account.username,
      passwordKey,
    });

    expect(response.status).toBe(200);
  });

  it("answers 401 for a wrong password and for an unknown identifier", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const client = new TestClient(harness);
    const wrongKey = await derivePasswordKey(
      "Wrong!123",
      (await passwordFields()).passwordSalt,
      10_000,
    );

    const wrong = await client.post("/api/auth/sign-in", {
      identifier: account.email,
      passwordKey: wrongKey,
    });
    expect(wrong.status).toBe(401);
    expect(await client.json(wrong)).toEqual({ error: true, message: "Invalid credentials" });

    const unknown = await client.post("/api/auth/sign-in", {
      identifier: "ghost@mantinebuilder.test",
      passwordKey: wrongKey,
    });
    expect(unknown.status).toBe(401);
    expect(client.cookie("session")).toBeUndefined();
  });

  it("rejects a malformed derived key with 400", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/auth/sign-in", {
      identifier: "someone@mantinebuilder.test",
      passwordKey: "too-short",
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toMatchObject({
      error: true,
      message: "Validation failed",
    });
  });

  it("answers 403 EMAIL_NOT_VERIFIED while the sign-up PIN is still pending", async () => {
    const client = new TestClient(harness);
    const account = {
      username: `p${createId().slice(1, 12)}`,
      email: `p${createId()}@mantinebuilder.test`,
      password: "Secreto!1",
    };
    await client.post("/api/auth/sign-up", await signUpBody(account));
    const passwordKey = await loginKey(client, account.email, account.password);

    const response = await client.post("/api/auth/sign-in", {
      identifier: account.email,
      passwordKey,
    });

    expect(response.status).toBe(403);
    expect(await client.json(response)).toEqual({
      error: true,
      code: "EMAIL_NOT_VERIFIED",
      message: "Please verify your email before signing in",
      email: account.email,
      resendBlocked: false,
    });
    expect(client.cookie("session")).toBeUndefined();
  });

  it("answers 409 PASSWORD_RESET_REQUIRED for an imported bcrypt-legacy account", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    await execute(
      harness,
      "UPDATE User SET passwordAlgo = 'bcrypt-legacy', passwordSalt = NULL, passwordIterations = NULL WHERE email = ?",
      account.email,
    );
    const client = new TestClient(harness);
    const passwordKey = await derivePasswordKey(account.password, "A".repeat(22), 10_000);

    const response = await client.post("/api/auth/sign-in", {
      identifier: account.email,
      passwordKey,
    });

    expect(response.status).toBe(409);
    expect(await client.json(response)).toMatchObject({
      error: true,
      code: "PASSWORD_RESET_REQUIRED",
    });
    expect(client.cookie("session")).toBeUndefined();
  });

  it("answers the session check with 401 when there is no cookie", async () => {
    const client = new TestClient(harness);
    const response = await client.get("/api/auth/check");

    expect(response.status).toBe(401);
    expect(await client.json(response)).toEqual({ error: true, message: "No session" });
  });

  it("answers the profile endpoint with 401 when signed out", async () => {
    const client = new TestClient(harness);
    const response = await client.get("/api/auth/session");

    expect(response.status).toBe(401);
    expect(await client.json(response)).toEqual({ error: true, message: "Not authenticated" });
  });

  it("clears the session on sign-out so later checks fail", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const client = new TestClient(harness);
    await signInAs(client, account);

    const out = await client.post("/api/auth/logout");

    expect(out.status).toBe(200);
    expect(await client.json(out)).toEqual({ success: true });
    expect(client.cookie("session")).toBeUndefined();
    expect((await client.get("/api/auth/check")).status).toBe(401);
  });

  it("answers 400 when signing out without a session", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/auth/logout");

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({ error: true, message: "Not signed in" });
  });

  it("reports an expired session as expired and removes it", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const client = new TestClient(harness);
    await signInAs(client, account);
    await execute(harness, "UPDATE Session SET expiresAt = ?", Date.now() - 1_000);

    const response = await client.get("/api/auth/check");

    expect(response.status).toBe(401);
    expect(await client.json(response)).toEqual({ error: true, message: "Session expired" });
    expect(client.cookie("session")).toBeUndefined();
  });

  it("keeps the signed-in user's session valid for the profile endpoint", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const client = new TestClient(harness);
    await signInAs(client, account);

    const profile = await client.json<{ email: string; locale: string; avatarUrl?: string }>(
      await client.get("/api/auth/session"),
    );

    expect(profile.email).toBe(account.email);
    expect(profile.locale).toBe("en");
    expect(profile.avatarUrl).toBeUndefined();
  });

  it("does not accept a confirmed PIN a second time", async () => {
    const client = new TestClient(harness);
    const account = newAccount();
    await client.post("/api/auth/sign-up", await signUpBody(account));
    const code = await codeSentTo(client, account.email);
    await client.post(
      `/api/auth/sign-up/confirm?email=${encodeURIComponent(account.email)}&code=${code}`,
    );

    const replay = await client.post(
      `/api/auth/sign-up/confirm?email=${encodeURIComponent(account.email)}&code=${code}`,
    );

    expect(replay.status).toBe(400);
    expect(await client.json(replay)).toEqual({
      error: true,
      message: "No pending verification found",
    });
  });
});
