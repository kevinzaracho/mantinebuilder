import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { adminRecoveryCode } from "../../src/db/schema";
import { TestClient } from "../helpers/client";
import { codeSentTo, passwordFields, TEST_PASSWORD } from "../helpers/accounts";
import { createHarness, type Harness } from "../helpers/harness";
import { preloginKey, seedAdmin, signInAdmin } from "./helpers";

const NEW_PASSWORD = "NewSecret!2";
const EMAIL = "pw@mantinebuilder.test";

describe("admin change, forgot and reset password", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
    await seedAdmin(harness, { email: EMAIL, username: "pw_admin" });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("refuses change-password without a session with 401", async () => {
    const response = await new TestClient(harness).post("/api/admin/auth/change-password", {});

    expect(response.status).toBe(401);
  });

  it("rejects a wrong current key with 400", async () => {
    const client = new TestClient(harness);
    await signInAdmin(client, EMAIL, TEST_PASSWORD);
    const next = await passwordFields(NEW_PASSWORD);
    const wrong = await passwordFields("Wrong!123");

    const response = await client.post("/api/admin/auth/change-password", {
      currentPasswordKey: wrong.passwordKey,
      newPasswordKey: next.passwordKey,
      newPasswordSalt: next.passwordSalt,
      newPasswordIterations: next.passwordIterations,
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "Current password is incorrect",
    });
  });

  it("changes the password and the new one signs in while the old one does not", async () => {
    const client = new TestClient(harness);
    await signInAdmin(client, EMAIL, TEST_PASSWORD);
    const currentPasswordKey = await preloginKey(client, EMAIL, TEST_PASSWORD);
    const next = await passwordFields(NEW_PASSWORD);

    const response = await client.post("/api/admin/auth/change-password", {
      currentPasswordKey,
      newPasswordKey: next.passwordKey,
      newPasswordSalt: next.passwordSalt,
      newPasswordIterations: next.passwordIterations,
    });
    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({
      success: true,
      message: "Password updated successfully",
    });

    const fresh = new TestClient(harness);
    expect((await signInAdmin(fresh, EMAIL, NEW_PASSWORD)).status).toBe(200);
    const stale = new TestClient(harness);
    expect((await signInAdmin(stale, EMAIL, TEST_PASSWORD)).status).toBe(401);
  });
});

describe("admin forgot and reset password", () => {
  let harness: Harness;
  const verifiedEmail = "recover@mantinebuilder.test";
  const unverifiedEmail = "pending@mantinebuilder.test";

  beforeAll(async () => {
    harness = await createHarness();
    await seedAdmin(harness, { email: verifiedEmail, username: "recover_admin" });
    await seedAdmin(harness, {
      email: unverifiedEmail,
      username: "pending_admin",
      verified: false,
    });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("answers forgot-password with the same success shape for unknown and unverified admins", async () => {
    const client = new TestClient(harness);
    const message = "If an admin account with this email exists, a recovery code has been sent.";

    const unknown = await client.post("/api/admin/auth/forgot-password", {
      email: "nobody@mantinebuilder.test",
    });
    expect(unknown.status).toBe(200);
    expect(await client.json(unknown)).toEqual({ success: true, message });

    const unverified = await client.post("/api/admin/auth/forgot-password", {
      email: unverifiedEmail,
    });
    expect(unverified.status).toBe(200);
    expect(await client.json(unverified)).toEqual({ success: true, message });

    const captured = await client.json<unknown[]>(
      await client.get(`/api/dev/emails?to=${encodeURIComponent(unverifiedEmail)}`),
    );
    expect(captured).toEqual([]);
  });

  it("sends a recovery code only to a verified admin", async () => {
    const client = new TestClient(harness);
    const response = await client.post("/api/admin/auth/forgot-password", { email: verifiedEmail });

    expect(response.status).toBe(200);
    expect(await codeSentTo(client, verifiedEmail)).toMatch(/^\d{6}$/);
  });

  it("rejects a wrong recovery code with 400", async () => {
    const client = new TestClient(harness);
    const next = await passwordFields(NEW_PASSWORD);
    const response = await client.post("/api/admin/auth/reset-password", {
      email: verifiedEmail,
      code: "000000",
      newPasswordKey: next.passwordKey,
      newPasswordSalt: next.passwordSalt,
      newPasswordIterations: next.passwordIterations,
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "Invalid or expired recovery code",
    });
  });

  it("rejects an expired recovery code and removes it", async () => {
    await getDb(harness.env)
      .insert(adminRecoveryCode)
      .values({
        id: createId(),
        email: verifiedEmail,
        code: "654321",
        expiresAt: new Date(Date.now() - 60_000),
      });
    const client = new TestClient(harness);
    const next = await passwordFields(NEW_PASSWORD);
    const response = await client.post("/api/admin/auth/reset-password", {
      email: verifiedEmail,
      code: "654321",
      newPasswordKey: next.passwordKey,
      newPasswordSalt: next.passwordSalt,
      newPasswordIterations: next.passwordIterations,
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "Recovery code has expired. Request a new one.",
    });
  });

  it("resets the password, revokes existing admin sessions and consumes the code", async () => {
    const session = new TestClient(harness);
    expect((await signInAdmin(session, verifiedEmail, TEST_PASSWORD)).status).toBe(200);
    expect((await session.get("/api/admin/auth/check")).status).toBe(200);

    const client = new TestClient(harness);
    await client.post("/api/admin/auth/forgot-password", { email: verifiedEmail });
    const code = await codeSentTo(client, verifiedEmail);
    const next = await passwordFields(NEW_PASSWORD);

    const response = await client.post("/api/admin/auth/reset-password", {
      email: verifiedEmail,
      code,
      newPasswordKey: next.passwordKey,
      newPasswordSalt: next.passwordSalt,
      newPasswordIterations: next.passwordIterations,
    });
    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({
      success: true,
      message: "Password reset successfully. You can now sign in.",
    });

    expect((await session.get("/api/admin/auth/check")).status).toBe(401);
    expect((await signInAdmin(new TestClient(harness), verifiedEmail, NEW_PASSWORD)).status).toBe(
      200,
    );

    const reused = await client.post("/api/admin/auth/reset-password", {
      email: verifiedEmail,
      code,
      newPasswordKey: next.passwordKey,
      newPasswordSalt: next.passwordSalt,
      newPasswordIterations: next.passwordIterations,
    });
    expect(reused.status).toBe(400);
  });
});
