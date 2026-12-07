import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { page, project, projectUserMember, theme, themeHistory, user } from "../../src/db/schema";
import { issueSession } from "../../src/lib/sessions";
import { TestClient } from "../helpers/client";
import type { Harness } from "../helpers/harness";

/** Inserts a verified user straight into D1. Password fields are unused by these tests. */
export async function seedUser(
  harness: Harness,
  username: string,
  options: { avatarFilename?: string } = {},
): Promise<string> {
  const id = createId();
  await getDb(harness.env)
    .insert(user)
    .values({
      id,
      username,
      email: `${username}@mantinebuilder.test`,
      passwordHash: "not-used-in-these-tests",
      avatarFilename: options.avatarFilename ?? null,
    });
  return id;
}

/** A TestClient whose cookie jar holds a real session row for `userId`. */
export async function clientFor(harness: Harness, userId: string): Promise<TestClient> {
  const { token } = await issueSession(getDb(harness.env), { userId, userAgent: "projects-test" });
  const client = new TestClient(harness);
  client.cookies.set("session", token);
  return client;
}

export async function seedProject(
  harness: Harness,
  name: string,
  members: Array<{ userId: string; role: "owner" | "editor" | "viewer" }>,
): Promise<string> {
  const db = getDb(harness.env);
  const id = createId();
  const now = new Date();
  await db.insert(project).values({ id, name, createdAt: now, updatedAt: now });
  for (const member of members) {
    await db.insert(projectUserMember).values({
      id: createId(),
      userId: member.userId,
      projectId: id,
      role: member.role,
      createdAt: now,
      updatedAt: now,
    });
  }
  return id;
}

export async function seedTheme(
  harness: Harness,
  projectId: string,
  name: string,
  json: Record<string, unknown> = { primaryColor: "teal" },
  updatedAt: Date = new Date(),
): Promise<string> {
  const id = createId();
  await getDb(harness.env).insert(theme).values({
    id,
    name,
    projectId,
    json,
    createdAt: updatedAt,
    updatedAt,
  });
  return id;
}

export async function seedPage(harness: Harness, projectId: string, name: string): Promise<string> {
  const id = createId();
  await getDb(harness.env).insert(page).values({ id, name, projectId, nodesJson: [] });
  return id;
}

/** Inserts a history row with an explicit timestamp (ms) and returns its id. */
export async function seedThemeHistory(
  harness: Harness,
  themeId: string,
  createdAtMs: number,
  json: Record<string, unknown>,
  changeType: "update" | "restore" = "update",
): Promise<string> {
  const id = createId();
  await getDb(harness.env)
    .insert(themeHistory)
    .values({
      id,
      themeId,
      userId: null,
      json,
      changeType,
      description: null,
      createdAt: new Date(createdAtMs),
    });
  return id;
}
