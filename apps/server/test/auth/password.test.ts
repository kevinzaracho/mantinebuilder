import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { codeSentTo } from "../helpers/accounts";
import { type Harness, createHarness } from "../helpers/harness";
import { execute, loginKey, newPasswordFields, signInAs, signUpAndConfirm } from "./flows";

const NEW_PASSWORD = "Nuevo!2024";

async function changePasswordBody(
  client: TestClient,
  email: string,
  currentPassword: string,
  newPassword: string,
  extra: Record<string, unknown> = {},
) {
  return {
    currentPasswordKey: await loginKey(client, email, currentPassword),
    ...(await newPasswordFields(newPassword)),
    ...extra,
  };
}

describe("password change, forgot and reset", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("changes the password when the current password is correct", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);

    const response = await client.post("/api/auth/change-password", {
      currentPasswordKey: await loginKey(client, account.email, account.password),
      ...(await newPasswordFields(NEW_PASSWORD)),
    });

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ message: "Password changed successfully" });

    const oldSignIn = await signInAs(new TestClient(harness), account);
    expect(oldSignIn.status).toBe(401);
    const newSignIn = await signInAs(new TestClient(harness), {
      ...account,
      password: NEW_PASSWORD,
    });
    expect(newSignIn.status).toBe(200);
  });

  it("refuses the change with a wrong current password", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);

    const response = await client.post(
      "/api/auth/change-password",
      await changePasswordBody(client, account.email, "Wrong!999", NEW_PASSWORD),
    );

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "Current password is incorrect",
    });
  });

  it("requires a session", async () => {
    const response = await new TestClient(harness).post(
      "/api/auth/change-password",
      await changePasswordBody(
        new TestClient(harness),
        "nobody@mantinebuilder.test",
        "Secreto!1",
        NEW_PASSWORD,
      ),
    );

    expect(response.status).toBe(401);
  });

  it("signs out the other sessions when revokeOtherSessions is set", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const other = new TestClient(harness);
    await signInAs(other, account);
    expect((await other.get("/api/auth/check")).status).toBe(200);

    const response = await owner.post(
      "/api/auth/change-password",
      await changePasswordBody(owner, account.email, account.password, NEW_PASSWORD, {
        revokeOtherSessions: true,
      }),
    );

    expect(response.status).toBe(200);
    expect((await other.get("/api/auth/check")).status).toBe(401);
    expect((await owner.get("/api/auth/check")).status).toBe(200);
  });

  it("keeps other sessions when revokeOtherSessions is not set", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const other = new TestClient(harness);
    await signInAs(other, account);

    await owner.post(
      "/api/auth/change-password",
      await changePasswordBody(owner, account.email, account.password, NEW_PASSWORD),
    );

    expect((await other.get("/api/auth/check")).status).toBe(200);
  });

  it("resets the password with the code from forgot-password", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);

    const requested = await client.post("/api/auth/forgot-password", { identifier: account.email });
    expect(requested.status).toBe(200);
    expect(await client.json(requested)).toEqual({
      success: true,
      message: "Recovery code sent to your email",
    });
    const code = await codeSentTo(client, account.email);

    const reset = await client.post("/api/auth/reset-password", {
      identifier: account.username,
      code,
      ...(await newPasswordFields(NEW_PASSWORD)),
    });
    expect(reset.status).toBe(200);
    expect(await client.json(reset)).toEqual({
      success: true,
      message: "Password updated successfully",
    });

    expect(
      (await signInAs(new TestClient(harness), { ...account, password: NEW_PASSWORD })).status,
    ).toBe(200);
  });

  it("accepts the recovery endpoints with an email field as well as identifier", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);
    await client.post("/api/auth/recovery/email", { identifier: account.email });
    const code = await codeSentTo(client, account.email);

    const reset = await client.post("/api/auth/recovery/email/confirm", {
      email: account.email,
      code,
      ...(await newPasswordFields(NEW_PASSWORD)),
    });

    expect(reset.status).toBe(200);
  });

  it("always answers the same success for an unknown identifier", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/auth/forgot-password", {
      identifier: "nobody@mantinebuilder.test",
    });

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({
      success: true,
      message: "If the email exists, a recovery code will be sent",
    });
  });

  it("rejects a wrong or expired recovery code", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);
    await client.post("/api/auth/forgot-password", { identifier: account.email });
    const code = await codeSentTo(client, account.email);
    const wrong = code === "000000" ? "111111" : "000000";

    const badCode = await client.post("/api/auth/reset-password", {
      identifier: account.email,
      code: wrong,
      ...(await newPasswordFields(NEW_PASSWORD)),
    });
    expect(badCode.status).toBe(400);
    expect(await client.json(badCode)).toEqual({ error: true, message: "Invalid code" });

    await execute(
      harness,
      "UPDATE RecoveryCode SET expiresAt = ? WHERE email = ?",
      Date.now() - 1_000,
      account.email,
    );
    const expired = await client.post("/api/auth/reset-password", {
      identifier: account.email,
      code,
      ...(await newPasswordFields(NEW_PASSWORD)),
    });
    expect(expired.status).toBe(400);
    expect(await client.json(expired)).toEqual({ error: true, message: "Code expired" });
  });

  it("lets a legacy bcrypt account recover by email code and then sign in", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);
    await execute(
      harness,
      "UPDATE User SET passwordAlgo = 'bcrypt-legacy', passwordSalt = NULL, passwordIterations = NULL WHERE email = ?",
      account.email,
    );

    const legacyChange = await client.post(
      "/api/auth/change-password",
      await changePasswordBody(client, account.email, account.password, NEW_PASSWORD),
    );
    expect(legacyChange.status).toBe(409);
    expect(await client.json(legacyChange)).toMatchObject({ code: "PASSWORD_RESET_REQUIRED" });

    await client.post("/api/auth/recovery/email", { identifier: account.email });
    const code = await codeSentTo(client, account.email);
    const reset = await client.post("/api/auth/recovery/email/confirm", {
      identifier: account.email,
      code,
      ...(await newPasswordFields(NEW_PASSWORD)),
    });
    expect(reset.status).toBe(200);

    const signIn = await signInAs(new TestClient(harness), { ...account, password: NEW_PASSWORD });
    expect(signIn.status).toBe(200);
  });
});
