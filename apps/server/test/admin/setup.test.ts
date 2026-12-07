import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { adminUser } from "../../src/db/schema";
import { TestClient } from "../helpers/client";
import { codeSentTo, passwordFields } from "../helpers/accounts";
import { createHarness, type Harness } from "../helpers/harness";

const SETUP_EMAIL = "first@mantinebuilder.test";
const SETUP_USERNAME = "first_admin";

describe("admin setup flow", () => {
  let harness: Harness;
  let client: TestClient;

  beforeAll(async () => {
    harness = await createHarness();
    client = new TestClient(harness);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("reports that no admin exists before setup", async () => {
    const response = await client.get("/api/admin/auth/setup-status");

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ adminExists: false });
  });

  it("rejects a setup body that does not match the schema with a validation tree", async () => {
    const response = await client.post("/api/admin/auth/setup", { username: "x", email: "nope" });

    expect(response.status).toBe(400);
    const body = await client.json<{ errors: unknown[] }>(response);
    expect(Array.isArray(body.errors)).toBe(true);
  });

  it("creates the first admin, stores a hashed key and sends a verification code", async () => {
    const fields = await passwordFields("Secreto!1");
    const response = await client.post("/api/admin/auth/setup", {
      username: SETUP_USERNAME,
      email: SETUP_EMAIL,
      passwordKey: fields.passwordKey,
      passwordSalt: fields.passwordSalt,
      passwordIterations: fields.passwordIterations,
    });

    expect(response.status).toBe(201);
    expect(await client.json(response)).toEqual({
      success: true,
      message: "Admin account created. Check your email for the verification code.",
    });

    const row = await getDb(harness.env)
      .select()
      .from(adminUser)
      .where(eq(adminUser.email, SETUP_EMAIL))
      .get();
    expect(row?.emailVerified).toBe(false);
    expect(row?.passwordHash).not.toBe(fields.passwordKey);
    expect(row?.passwordAlgo).toBe("pbkdf2c-hmac");

    expect(await codeSentTo(client, SETUP_EMAIL)).toMatch(/^\d{6}$/);
  });

  it("reports that an admin exists after setup", async () => {
    const response = await client.get("/api/admin/auth/setup-status");

    expect(await client.json(response)).toEqual({ adminExists: true });
  });

  it("refuses a second setup with 403 once an admin exists", async () => {
    const fields = await passwordFields();
    const response = await client.post("/api/admin/auth/setup", {
      username: "second_admin",
      email: "second@mantinebuilder.test",
      passwordKey: fields.passwordKey,
      passwordSalt: fields.passwordSalt,
      passwordIterations: fields.passwordIterations,
    });

    expect(response.status).toBe(403);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "An admin account already exists. Setup is disabled.",
    });
  });

  it("rejects a wrong verification code with 400", async () => {
    const response = await client.post("/api/admin/auth/setup/confirm", {
      email: SETUP_EMAIL,
      code: "000000",
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "Invalid verification code",
    });
  });

  it("returns 404 when confirming an address with no pending verification", async () => {
    const response = await client.post("/api/admin/auth/setup/confirm", {
      email: "nobody@mantinebuilder.test",
      code: "123456",
    });

    expect(response.status).toBe(404);
  });

  it("verifies the admin with the correct code", async () => {
    const code = await codeSentTo(client, SETUP_EMAIL);
    const response = await client.post("/api/admin/auth/setup/confirm", {
      email: SETUP_EMAIL,
      code,
    });

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({
      success: true,
      message: "Email verified successfully. You can now sign in.",
    });

    const row = await getDb(harness.env)
      .select({ emailVerified: adminUser.emailVerified })
      .from(adminUser)
      .where(eq(adminUser.email, SETUP_EMAIL))
      .get();
    expect(row?.emailVerified).toBe(true);
  });

  it("consumes the pending code so it cannot be used twice", async () => {
    const response = await client.post("/api/admin/auth/setup/confirm", {
      email: SETUP_EMAIL,
      code: "123456",
    });

    expect(response.status).toBe(404);
  });
});
