import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { codeSentTo, passwordFields } from "../helpers/accounts";
import { type Harness, createHarness } from "../helpers/harness";
import { execute, newAccount, signUpAndConfirm, signUpBody } from "./flows";

describe("sign-up and confirmation", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("creates a pending account, mails a PIN, and confirms it into a session", async () => {
    const client = new TestClient(harness);
    const account = newAccount();

    const created = await client.post("/api/auth/sign-up", await signUpBody(account));
    expect(created.status).toBe(201);
    expect(await client.json(created)).toEqual({
      success: true,
      message: "Verification code sent to your email",
    });

    const code = await codeSentTo(client, account.email);
    expect(code).toMatch(/^\d{6}$/);

    const confirmed = await client.post(
      `/api/auth/sign-up/confirm?email=${encodeURIComponent(account.email)}&code=${code}`,
    );
    expect(confirmed.status).toBe(200);
    expect(await client.json(confirmed)).toEqual({ success: true });
    expect(client.cookie("session")).toBeDefined();

    const session = await client.get("/api/auth/session");
    expect(await client.json(session)).toMatchObject({
      email: account.email,
      username: account.username,
      locale: "en",
    });
  });

  it("stores the password as an HMAC of the derived key, never the key itself", async () => {
    const client = new TestClient(harness);
    const account = newAccount();
    const fields = await passwordFields(account.password);

    await client.post("/api/auth/sign-up", {
      username: account.username,
      email: account.email,
      passwordKey: fields.passwordKey,
      passwordSalt: fields.passwordSalt,
      passwordIterations: fields.passwordIterations,
    });

    const row = await harness.env.DB.prepare(
      "SELECT passwordHash, passwordSalt, passwordIterations, passwordAlgo FROM User WHERE email = ?",
    )
      .bind(account.email)
      .first<{
        passwordHash: string;
        passwordSalt: string;
        passwordIterations: number;
        passwordAlgo: string;
      }>();

    expect(row?.passwordHash).toHaveLength(43);
    expect(row?.passwordHash).not.toBe(fields.passwordKey);
    expect(row?.passwordSalt).toBe(fields.passwordSalt);
    expect(row?.passwordIterations).toBe(fields.passwordIterations);
    expect(row?.passwordAlgo).toBe("pbkdf2c-hmac");
  });

  it("rejects an invalid body with the zod tree in the response", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/auth/sign-up", {
      username: "x",
      email: "not-an-email",
    });
    const body = await client.json<{ errors: string[]; properties: Record<string, unknown> }>(
      response,
    );

    expect(response.status).toBe(400);
    expect(body.properties).toHaveProperty("email");
  });

  it("returns 400 for a body that is not JSON", async () => {
    const client = new TestClient(harness);
    const response = await client.send("POST", "/api/auth/sign-up", {
      headers: { "content-type": "application/json" },
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({ error: true, message: "Invalid request body" });
  });

  it("refuses a second pending registration for the same email", async () => {
    const client = new TestClient(harness);
    const account = newAccount();
    await client.post("/api/auth/sign-up", await signUpBody(account));

    const again = await client.post("/api/auth/sign-up", await signUpBody(account));

    expect(again.status).toBe(400);
    expect(await client.json(again)).toEqual({
      error: "There's already a pending registration for this email",
      message: "Please check your email for the verification code",
    });
  });

  it("refuses an email that is already verified", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);

    const response = await client.post("/api/auth/sign-up", {
      ...(await signUpBody({ ...account, username: `${account.username}x` })),
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      properties: { email: { errors: ["This email is already registered"] } },
    });
  });

  it("refuses a username that is already taken", async () => {
    const client = new TestClient(harness);
    const taken = await signUpAndConfirm(client);
    const other = newAccount();

    const response = await client.post("/api/auth/sign-up", {
      ...(await signUpBody({ ...other, username: taken.username })),
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      properties: { username: { errors: ["This username is already taken"] } },
    });
  });

  it("rejects a wrong PIN and an expired PIN", async () => {
    const client = new TestClient(harness);
    const account = newAccount();
    await client.post("/api/auth/sign-up", await signUpBody(account));
    const code = await codeSentTo(client, account.email);
    const wrong = code === "000000" ? "111111" : "000000";

    const badCode = await client.post(
      `/api/auth/sign-up/confirm?email=${encodeURIComponent(account.email)}&code=${wrong}`,
    );
    expect(badCode.status).toBe(400);
    expect(await client.json(badCode)).toEqual({ error: true, message: "Invalid code" });

    await execute(
      harness,
      "UPDATE RegisteredCode SET expiresAt = ? WHERE email = ?",
      Date.now() - 1_000,
      account.email,
    );
    const expired = await client.post(
      `/api/auth/sign-up/confirm?email=${encodeURIComponent(account.email)}&code=${code}`,
    );
    expect(await client.json(expired)).toEqual({ error: true, message: "Code expired" });
  });

  it("reports missing query parameters on confirm", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/auth/sign-up/confirm");

    expect(response.status).toBe(400);
    expect(await client.json(response)).toMatchObject({
      error: true,
      message: "Error parsing confirmation data",
    });
  });

  it("sends a fresh PIN when the pending code has expired and the user re-submits", async () => {
    const client = new TestClient(harness);
    const account = newAccount();
    await client.post("/api/auth/sign-up", await signUpBody(account));
    await execute(
      harness,
      "UPDATE RegisteredCode SET expiresAt = ? WHERE email = ?",
      Date.now() - 1_000,
      account.email,
    );

    const response = await client.post("/api/auth/sign-up", await signUpBody(account));

    expect(response.status).toBe(201);
    expect(await client.json(response)).toEqual({
      success: true,
      message: "New verification code sent",
    });
  });

  it("reports verification status for a pending registration", async () => {
    const client = new TestClient(harness);
    const account = newAccount();
    await client.post("/api/auth/sign-up", await signUpBody(account));

    const response = await client.get(
      `/api/auth/sign-up/verification-status?email=${encodeURIComponent(account.email)}`,
    );
    const body = await client.json<Record<string, unknown>>(response);

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      success: true,
      emailSentCount: 1,
      maxAttempts: 3,
      remainingAttempts: 2,
      emailFailed: false,
      resendBlocked: false,
      canResend: false,
      codeExpired: false,
    });
  });

  it("answers 400 and 404 for verification status without or with an unknown email", async () => {
    const client = new TestClient(harness);

    expect((await client.get("/api/auth/sign-up/verification-status")).status).toBe(400);
    const unknown = await client.get(
      "/api/auth/sign-up/verification-status?email=ghost@mantinebuilder.test",
    );
    expect(unknown.status).toBe(404);
  });

  it("resends a PIN after the cooldown and blocks after the maximum attempts", async () => {
    const client = new TestClient(harness);
    const account = newAccount();
    await client.post("/api/auth/sign-up", await signUpBody(account));

    const cooldown = await client.post("/api/auth/sign-up/resend-code", { email: account.email });
    expect(cooldown.status).toBe(429);
    expect(await client.json(cooldown)).toMatchObject({ code: "COOLDOWN_ACTIVE" });

    await execute(
      harness,
      "UPDATE RegisteredCode SET lastEmailSentAt = ? WHERE email = ?",
      Date.now() - 11 * 60_000,
      account.email,
    );
    const resent = await client.post("/api/auth/sign-up/resend-code", { email: account.email });
    expect(resent.status).toBe(200);
    expect(await client.json(resent)).toEqual({
      success: true,
      message: "New verification code sent to your email",
      remainingAttempts: 1,
      emailSentCount: 2,
    });

    await execute(
      harness,
      "UPDATE RegisteredCode SET emailSentCount = 3, lastEmailSentAt = ? WHERE email = ?",
      Date.now() - 11 * 60_000,
      account.email,
    );
    const blocked = await client.post("/api/auth/sign-up/resend-code", { email: account.email });
    expect(blocked.status).toBe(403);
    expect(await client.json(blocked)).toMatchObject({ code: "RESEND_BLOCKED" });
  });

  it("rejects resending for an address with no pending registration", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/auth/sign-up/resend-code", {
      email: "none@mantinebuilder.test",
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "No pending registration found for this email",
    });
  });
});
