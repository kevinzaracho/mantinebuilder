import { derivePasswordKey } from "@shared/auth/kdf";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import {
  adminUser,
  experienceReview,
  errorLog,
  page,
  project,
  projectUserMember,
  session,
  theme,
  user,
} from "../../src/db/schema";
import { sha256Base64Url, randomToken } from "../../src/lib/crypto";
import { PASSWORD_ALGO, hashPasswordKey } from "../../src/lib/passwords";
import { passwordFields, TEST_PASSWORD } from "../helpers/accounts";
import type { Harness } from "../helpers/harness";
import type { TestClient } from "../helpers/client";

export const ADMIN_EMAIL = "root@mantinebuilder.test";
export const ADMIN_USERNAME = "root_admin";

export interface SeededAdmin {
  id: string;
  email: string;
  username: string;
  password: string;
}

/** Inserts an admin with a real derived key (pbkdf2c-hmac, peppered HMAC). */
export async function seedAdmin(
  harness: Harness,
  options: { email?: string; username?: string; password?: string; verified?: boolean } = {},
): Promise<SeededAdmin> {
  const email = options.email ?? ADMIN_EMAIL;
  const username = options.username ?? ADMIN_USERNAME;
  const password = options.password ?? TEST_PASSWORD;
  const fields = await passwordFields(password);
  const id = createId();
  await getDb(harness.env)
    .insert(adminUser)
    .values({
      id,
      username,
      email,
      passwordHash: await hashPasswordKey(fields.passwordKey, harness.env.PASSWORD_PEPPER),
      passwordSalt: fields.passwordSalt,
      passwordIterations: fields.passwordIterations,
      passwordAlgo: PASSWORD_ALGO,
      emailVerified: options.verified ?? true,
    });
  return { id, email, username, password };
}

/** Derives the password key the way the browser does, using the salt the server stores. */
export async function preloginKey(
  client: TestClient,
  email: string,
  password: string,
): Promise<string> {
  const prelogin = await client.post("/api/admin/auth/prelogin", { email });
  const params = await client.json<{ salt: string; iterations: number }>(prelogin);
  return derivePasswordKey(password, params.salt, params.iterations);
}

/** Runs prelogin, derives the password key in the test, and posts sign-in. */
export async function signInAdmin(
  client: TestClient,
  email: string,
  password: string,
): Promise<Response> {
  const prelogin = await client.post("/api/admin/auth/prelogin", { email });
  const params = await client.json<{ salt: string; iterations: number }>(prelogin);
  const passwordKey = await derivePasswordKey(password, params.salt, params.iterations);
  return client.post("/api/admin/auth/sign-in", { email, passwordKey });
}

export async function seedUser(
  harness: Harness,
  options: {
    username: string;
    email: string;
    avatarFilename?: string | null;
    deleted?: boolean;
    createdAt?: Date;
  },
): Promise<string> {
  const id = createId();
  const now = options.createdAt ?? new Date();
  await getDb(harness.env)
    .insert(user)
    .values({
      id,
      username: options.username,
      email: options.email,
      passwordHash: "seeded-hash",
      passwordAlgo: PASSWORD_ALGO,
      avatarFilename: options.avatarFilename ?? null,
      locale: "es",
      createdAt: now,
      updatedAt: now,
      deletedAt: options.deleted ? now : null,
    });
  return id;
}

export async function seedProject(
  harness: Harness,
  options: { name: string; deleted?: boolean; createdAt?: Date; updatedAt?: Date },
): Promise<string> {
  const id = createId();
  const createdAt = options.createdAt ?? new Date();
  await getDb(harness.env)
    .insert(project)
    .values({
      id,
      name: options.name,
      createdAt,
      updatedAt: options.updatedAt ?? createdAt,
      deletedAt: options.deleted ? new Date() : null,
    });
  return id;
}

export async function addMember(
  harness: Harness,
  options: { userId: string; projectId: string; role: string; deleted?: boolean },
): Promise<void> {
  await getDb(harness.env)
    .insert(projectUserMember)
    .values({
      id: createId(),
      userId: options.userId,
      projectId: options.projectId,
      role: options.role,
      deletedAt: options.deleted ? new Date() : null,
    });
}

export async function seedTheme(
  harness: Harness,
  options: { projectId: string; name: string; deleted?: boolean },
): Promise<string> {
  const id = createId();
  await getDb(harness.env)
    .insert(theme)
    .values({
      id,
      name: options.name,
      projectId: options.projectId,
      json: {},
      deletedAt: options.deleted ? new Date() : null,
    });
  return id;
}

export async function seedPage(
  harness: Harness,
  options: { projectId: string; name: string; deleted?: boolean },
): Promise<string> {
  const id = createId();
  await getDb(harness.env)
    .insert(page)
    .values({
      id,
      name: options.name,
      projectId: options.projectId,
      nodesJson: [],
      deletedAt: options.deleted ? new Date() : null,
    });
  return id;
}

/** Inserts a user session row with an arbitrary expiry (only the hash is stored). */
export async function seedSession(
  harness: Harness,
  options: { userId: string; expiresAt: Date; createdAt?: Date },
): Promise<string> {
  const id = createId();
  await getDb(harness.env)
    .insert(session)
    .values({
      id,
      tokenHash: await sha256Base64Url(randomToken(32)),
      userId: options.userId,
      userAgent: "Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15",
      createdAt: options.createdAt ?? new Date(),
      expiresAt: options.expiresAt,
    });
  return id;
}

export async function seedErrorLog(
  harness: Harness,
  options: { message: string; source: string; level?: string; createdAt?: Date },
): Promise<void> {
  await getDb(harness.env)
    .insert(errorLog)
    .values({
      id: createId(),
      message: options.message,
      source: options.source,
      level: options.level ?? "error",
      createdAt: options.createdAt ?? new Date(),
    });
}

export async function seedReview(
  harness: Harness,
  options: { rating: string; comment?: string | null },
): Promise<void> {
  await getDb(harness.env)
    .insert(experienceReview)
    .values({ id: createId(), rating: options.rating, comment: options.comment ?? null });
}
