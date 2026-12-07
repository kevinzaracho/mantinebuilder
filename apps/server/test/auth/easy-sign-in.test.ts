import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { execute, scalar, signInAs, signUpAndConfirm } from "./flows";

describe("easy sign-in", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("creates the easySignIn cookie when signing in with easySignIn set", async () => {
    const account = await signUpAndConfirm(new TestClient(harness));
    const device = new TestClient(harness);

    const response = await signInAs(device, account, { easySignIn: true });

    expect(response.status).toBe(200);
    expect(device.cookie("easySignIn")).toBeTruthy();
    const emails = await scalar<string>(
      harness,
      "SELECT emails FROM EasySignIn WHERE token = ?",
      device.cookie("easySignIn") ?? "",
    );
    expect(JSON.parse(emails ?? "[]")).toEqual([account.email]);
  });

  it("reports the device's users when the easySignIn cookie is present", async () => {
    const account = await signUpAndConfirm(new TestClient(harness));
    const device = new TestClient(harness);
    await signInAs(device, account, { easySignIn: true });

    const response = await device.get("/api/auth/check/easysignin");

    expect(response.status).toBe(200);
    expect(await device.json(response)).toEqual({
      easySignInAvailable: true,
      users: [{ username: account.username }],
    });
  });

  it("reports no_token when the device has no easySignIn cookie", async () => {
    const response = await new TestClient(harness).get("/api/auth/check/easysignin");

    expect(await response.json()).toEqual({ easySignInAvailable: false, reason: "no_token" });
  });

  it("signs the device in as the chosen user with a new session", async () => {
    const account = await signUpAndConfirm(new TestClient(harness));
    const device = new TestClient(harness);
    await signInAs(device, account, { easySignIn: true });

    const response = await device.post("/api/auth/check/easysignin/use", {
      username: account.username,
    });

    expect(response.status).toBe(200);
    expect(await device.json(response)).toEqual({ success: true });
    expect((await device.get("/api/auth/check")).status).toBe(200);
  });

  it("answers user_deleted for a username the device does not know", async () => {
    const account = await signUpAndConfirm(new TestClient(harness));
    const device = new TestClient(harness);
    await signInAs(device, account, { easySignIn: true });

    const response = await device.post("/api/auth/check/easysignin/use", { username: "stranger" });

    expect(await device.json(response)).toEqual({
      easySignInAvailable: false,
      reason: "user_deleted",
    });
  });

  it("answers token_expired once the device token has expired", async () => {
    const account = await signUpAndConfirm(new TestClient(harness));
    const device = new TestClient(harness);
    await signInAs(device, account, { easySignIn: true });
    await execute(harness, "UPDATE EasySignIn SET expiresAt = ?", Date.now() - 1_000);

    const response = await device.get("/api/auth/check/easysignin");

    expect(await device.json(response)).toEqual({
      easySignInAvailable: false,
      reason: "token_expired",
    });
  });

  it("lists the device token for the account, merges a second account, and lets the account remove itself", async () => {
    const first = await signUpAndConfirm(new TestClient(harness));
    const second = await signUpAndConfirm(new TestClient(harness));
    const device = new TestClient(harness);
    await signInAs(device, first, { easySignIn: true });
    await signInAs(device, second, { easySignIn: true });

    const firstClient = new TestClient(harness);
    await signInAs(firstClient, first);
    const tokens = await firstClient.json<
      { id: string; shareWithEmailsCount?: number; thisDevice: boolean }[]
    >(await firstClient.get("/api/auth/easysignin"));

    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({ shareWithEmailsCount: 2, thisDevice: false });

    const removed = await firstClient.post("/api/auth/easysignin/delete", {
      tokenId: tokens[0]?.id,
    });
    expect(removed.status).toBe(200);
    expect(await firstClient.json(removed)).toEqual({ success: true });

    const afterRemoval = await firstClient.json<unknown[]>(
      await firstClient.get("/api/auth/easysignin"),
    );
    expect(afterRemoval).toHaveLength(0);

    const deviceView = await device.get("/api/auth/check/easysignin");
    expect(await device.json(deviceView)).toEqual({
      easySignInAvailable: true,
      users: [{ username: second.username }],
    });
  });

  it("shows the device token as thisDevice to the device that holds the cookie", async () => {
    const account = await signUpAndConfirm(new TestClient(harness));
    const device = new TestClient(harness);
    await signInAs(device, account, { easySignIn: true });

    const tokens = await device.json<{ thisDevice: boolean }[]>(
      await device.get("/api/auth/easysignin"),
    );

    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({ thisDevice: true });
  });

  it("answers 404 when removing a token that does not include the account", async () => {
    const account = await signUpAndConfirm(new TestClient(harness));
    const device = new TestClient(harness);
    await signInAs(device, account, { easySignIn: true });
    const tokenId = await scalar<string>(
      harness,
      "SELECT id FROM EasySignIn WHERE emails LIKE ?",
      `%"${account.email}"%`,
    );
    const stranger = await signUpAndConfirm(new TestClient(harness));
    const strangerClient = new TestClient(harness);
    await signInAs(strangerClient, stranger);

    const response = await strangerClient.post("/api/auth/easysignin/delete", { tokenId });

    expect(response.status).toBe(404);
    expect(await strangerClient.json(response)).toEqual({
      error: true,
      message: "Easy Sign-In token not found",
    });
  });
});
