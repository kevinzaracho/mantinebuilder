import { derivePasswordKey } from "@shared/auth/kdf";
import type { TestClient } from "../helpers/client";
import {
  codeSentTo,
  passwordFields,
  TEST_KDF_ITERATIONS,
  TEST_PASSWORD,
} from "../helpers/accounts";
import type { Harness } from "../helpers/harness";

export interface Account {
  username: string;
  email: string;
  password: string;
}

/** A unique, valid account (username 3-30 chars, email unique per test file). */
export function newAccount(password: string = TEST_PASSWORD): Account {
  const unique = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  return {
    username: `u${unique}`,
    email: `u${unique}@mantinebuilder.test`,
    password,
  };
}

/** Sign-up request body for an account. */
export async function signUpBody(account: Account) {
  return {
    username: account.username,
    email: account.email,
    ...(await passwordFields(account.password)),
  };
}

/** Full sign-up: request, read the PIN from the dev mailbox, confirm (sets the session cookie). */
export async function signUpAndConfirm(
  client: TestClient,
  account: Account = newAccount(),
): Promise<Account> {
  const created = await client.post("/api/auth/sign-up", await signUpBody(account));
  if (created.status !== 201) {
    throw new Error(`sign-up failed with ${created.status}`);
  }
  const code = await codeSentTo(client, account.email);
  const confirmed = await client.post(
    `/api/auth/sign-up/confirm?email=${encodeURIComponent(account.email)}&code=${code}`,
  );
  if (confirmed.status !== 200) {
    throw new Error(`sign-up confirm failed with ${confirmed.status}`);
  }
  return account;
}

/**
 * The derived password key for `identifier`, obtained the way the browser does it: call
 * /prelogin for the salt and iteration count, then run the KDF.
 */
export async function loginKey(
  client: TestClient,
  identifier: string,
  password: string,
): Promise<string> {
  const response = await client.post("/api/auth/prelogin", { identifier });
  const params = await client.json<{ salt: string; iterations: number }>(response);
  return derivePasswordKey(password, params.salt, params.iterations);
}

/** Sign-in as an account. Extra body fields (such as easySignIn) are merged in. */
export async function signInAs(
  client: TestClient,
  account: Account,
  extra: Record<string, unknown> = {},
): Promise<Response> {
  const passwordKey = await loginKey(client, account.email, account.password);
  return client.post("/api/auth/sign-in", { identifier: account.email, passwordKey, ...extra });
}

/** Derived key for a brand-new password, with the salt and iterations needed to store it. */
export async function newPasswordFields(password: string) {
  const fields = await passwordFields(password);
  return {
    newPasswordKey: fields.passwordKey,
    newPasswordSalt: fields.passwordSalt,
    newPasswordIterations: TEST_KDF_ITERATIONS,
  };
}

/** Runs a parameterised statement against the harness database. */
export async function execute(harness: Harness, sql: string, ...params: unknown[]): Promise<void> {
  await harness.env.DB.prepare(sql)
    .bind(...params)
    .run();
}

/** Reads one value from the harness database. */
export async function scalar<T>(
  harness: Harness,
  sql: string,
  ...params: unknown[]
): Promise<T | null> {
  const row = await harness.env.DB.prepare(sql)
    .bind(...params)
    .first<Record<string, T>>();
  if (!row) {
    return null;
  }
  const [value] = Object.values(row);
  return value ?? null;
}
