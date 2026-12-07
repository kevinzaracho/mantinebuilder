import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { codeSentTo } from "../helpers/accounts";
import { type Harness, createHarness } from "../helpers/harness";
import { execute, loginKey, newAccount, scalar, signInAs, signUpAndConfirm } from "./flows";

describe("email, username and account deletion", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  async function changeEmailBody(
    client: TestClient,
    email: string,
    password: string,
    newEmail: string,
  ) {
    return { newEmail, passwordKey: await loginKey(client, email, password) };
  }

  it("requests an email change with the password, then confirms it with the mailed code", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);
    const newEmail = `moved${crypto.randomUUID().slice(0, 8)}@mantinebuilder.test`;

    const requested = await client.post(
      "/api/auth/change-email",
      await changeEmailBody(client, account.email, account.password, newEmail),
    );
    expect(requested.status).toBe(200);
    expect(await client.json(requested)).toEqual({
      message: "Verification code sent to new email",
    });

    const code = await codeSentTo(client, newEmail);
    const wrong = await client.patch("/api/auth/change-email", {
      code: code === "000000" ? "111111" : "000000",
    });
    expect(wrong.status).toBe(400);
    expect(await client.json(wrong)).toEqual({ error: true, message: "Invalid verification code" });

    const confirmed = await client.patch("/api/auth/change-email", { code });
    expect(confirmed.status).toBe(200);
    expect(await client.json(confirmed)).toEqual({ message: "Email changed successfully" });

    expect((await signInAs(new TestClient(harness), { ...account, email: newEmail })).status).toBe(
      200,
    );
  });

  it("refuses an email change with a wrong password, the same email, or an email in use", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);
    const other = await signUpAndConfirm(new TestClient(harness));

    const wrongPassword = await client.post(
      "/api/auth/change-email",
      await changeEmailBody(
        client,
        account.email,
        "Wrong!999",
        `fresh${crypto.randomUUID().slice(0, 6)}@mantinebuilder.test`,
      ),
    );
    expect(wrongPassword.status).toBe(400);
    expect(await client.json(wrongPassword)).toEqual({
      error: true,
      message: "Password is incorrect",
    });

    const same = await client.post(
      "/api/auth/change-email",
      await changeEmailBody(client, account.email, account.password, account.email),
    );
    expect(await client.json(same)).toEqual({
      error: true,
      message: "New email is the same as current email",
    });

    const inUse = await client.post(
      "/api/auth/change-email",
      await changeEmailBody(client, account.email, account.password, other.email),
    );
    expect(await client.json(inUse)).toEqual({ error: true, message: "Email is already in use" });
  });

  it("rejects a confirmation with no pending change and an expired one", async () => {
    const client = new TestClient(harness);
    await signUpAndConfirm(client);

    const none = await client.patch("/api/auth/change-email", { code: "123456" });
    expect(await client.json(none)).toEqual({
      error: true,
      message: "No pending email change found",
    });

    const account = newAccount();
    await signUpAndConfirm(client, account);
    const newEmail = `late${crypto.randomUUID().slice(0, 8)}@mantinebuilder.test`;
    await client.post(
      "/api/auth/change-email",
      await changeEmailBody(client, account.email, account.password, newEmail),
    );
    await execute(harness, "UPDATE PendingEmailChange SET expiresAt = ?", Date.now() - 1_000);

    const expired = await client.patch("/api/auth/change-email", { code: "123456" });
    expect(await client.json(expired)).toEqual({
      error: true,
      message: "Verification code has expired",
    });
  });

  it("changes the username when the password is correct", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);
    const newUsername = `n${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;

    const response = await client.post("/api/auth/change-username", {
      newUsername,
      passwordKey: await loginKey(client, account.email, account.password),
    });

    expect(response.status).toBe(200);
    expect(await client.json(response)).toEqual({ message: "Username changed successfully" });
    const profile = await client.json<{ username: string }>(await client.get("/api/auth/session"));
    expect(profile.username).toBe(newUsername);
  });

  it("refuses a username change with a wrong password, the same name, or a taken name", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);
    const taken = await signUpAndConfirm(new TestClient(harness));
    const key = await loginKey(client, account.email, account.password);

    const wrong = await client.post("/api/auth/change-username", {
      newUsername: `w${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`,
      passwordKey: await loginKey(client, account.email, "Wrong!999"),
    });
    expect(await client.json(wrong)).toEqual({ error: true, message: "Password is incorrect" });

    const same = await client.post("/api/auth/change-username", {
      newUsername: account.username,
      passwordKey: key,
    });
    expect(await client.json(same)).toEqual({
      error: true,
      message: "New username is the same as current username",
    });

    const duplicate = await client.post("/api/auth/change-username", {
      newUsername: taken.username,
      passwordKey: key,
    });
    expect(await client.json(duplicate)).toEqual({
      error: true,
      message: "Username is already taken",
    });
  });

  it("soft-deletes the account, removes its sessions, and blocks later sign-in", async () => {
    const owner = new TestClient(harness);
    const account = await signUpAndConfirm(owner);
    const other = new TestClient(harness);
    await signInAs(other, account);

    const wrong = await owner.post("/api/auth/delete-account", {
      passwordKey: await loginKey(owner, account.email, "Wrong!999"),
      confirmText: "DELETE",
    });
    expect(wrong.status).toBe(400);

    const deleted = await owner.post("/api/auth/delete-account", {
      passwordKey: await loginKey(owner, account.email, account.password),
      confirmText: "DELETE",
    });
    expect(deleted.status).toBe(200);
    expect(await owner.json(deleted)).toEqual({ message: "Account deleted successfully" });

    const deletedAt = await scalar<number>(
      harness,
      "SELECT deletedAt FROM User WHERE email = ?",
      account.email,
    );
    expect(deletedAt).not.toBeNull();
    const sessions = await scalar<number>(
      harness,
      "SELECT count(*) FROM Session WHERE userId = (SELECT id FROM User WHERE email = ?)",
      account.email,
    );
    expect(sessions).toBe(0);

    expect((await other.get("/api/auth/check")).status).toBe(401);
    expect((await signInAs(new TestClient(harness), account)).status).toBe(401);
  });

  it("requires the confirm text and a session for account deletion", async () => {
    const client = new TestClient(harness);
    const account = await signUpAndConfirm(client);
    const key = await loginKey(client, account.email, account.password);

    const noConfirm = await client.post("/api/auth/delete-account", {
      passwordKey: key,
      confirmText: "yes",
    });
    expect(noConfirm.status).toBe(400);

    const anonymous = await new TestClient(harness).post("/api/auth/delete-account", {
      passwordKey: key,
      confirmText: "DELETE",
    });
    expect(anonymous.status).toBe(401);
  });
});
