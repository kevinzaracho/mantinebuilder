import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { PASSWORD_KDF } from "@shared/auth/kdf";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { execute, newAccount, signUpAndConfirm } from "./flows";

describe("POST /api/auth/prelogin", () => {
  let harness: Harness;
  let client: TestClient;

  beforeAll(async () => {
    harness = await createHarness();
    client = new TestClient(harness);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("returns the stored salt and iterations for a known email", async () => {
    const account = await signUpAndConfirm(client);
    const response = await client.post("/api/auth/prelogin", { email: account.email });
    const body = await client.json<{ algorithm: string; iterations: number; salt: string }>(
      response,
    );

    expect(response.status).toBe(200);
    expect(body.algorithm).toBe("pbkdf2-sha256");
    expect(body.iterations).toBe(10_000);
    expect(body.salt).toHaveLength(22);
  });

  it("returns the same salt for a username identifier as for the email", async () => {
    const account = newAccount();
    await signUpAndConfirm(client, account);
    const byEmail = await client.json<{ salt: string }>(
      await client.post("/api/auth/prelogin", { email: account.email }),
    );
    const byUsername = await client.json<{ salt: string }>(
      await client.post("/api/auth/prelogin", { identifier: account.username }),
    );

    expect(byUsername.salt).toBe(byEmail.salt);
  });

  it("returns a deterministic fake salt with default iterations for unknown emails", async () => {
    const first = await client.json<{ algorithm: string; iterations: number; salt: string }>(
      await client.post("/api/auth/prelogin", { email: "nobody@mantinebuilder.test" }),
    );
    const second = await client.json<{ salt: string }>(
      await client.post("/api/auth/prelogin", { email: "nobody@mantinebuilder.test" }),
    );

    expect(first.algorithm).toBe("pbkdf2-sha256");
    expect(first.iterations).toBe(PASSWORD_KDF.iterations);
    expect(first.salt).toHaveLength(22);
    expect(second.salt).toBe(first.salt);
  });

  it("returns the same shape with a fake salt for a legacy bcrypt account", async () => {
    const account = newAccount();
    await signUpAndConfirm(client, account);
    await execute(
      harness,
      "UPDATE User SET passwordAlgo = 'bcrypt-legacy', passwordSalt = NULL, passwordIterations = NULL WHERE email = ?",
      account.email,
    );

    const response = await client.post("/api/auth/prelogin", { email: account.email });
    const body = await client.json<{ algorithm: string; iterations: number; salt: string }>(
      response,
    );

    expect(response.status).toBe(200);
    expect(body.iterations).toBe(PASSWORD_KDF.iterations);
    expect(body.salt).toHaveLength(22);
    expect(Object.keys(body).sort()).toEqual(["algorithm", "iterations", "salt"]);
  });

  it("rejects a body without email or identifier", async () => {
    const response = await client.post("/api/auth/prelogin", {});

    expect(response.status).toBe(400);
    expect(await client.json(response)).toMatchObject({
      error: true,
      message: "Validation failed",
    });
  });

  it("rejects a body that is not JSON", async () => {
    const response = await client.send("POST", "/api/auth/prelogin", {
      headers: { "content-type": "application/json" },
    });

    expect(response.status).toBe(400);
  });
});
