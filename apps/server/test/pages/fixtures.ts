import type { ProjectRole } from "@shared/roles";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import {
  page,
  pageHistory,
  pagePreview,
  project,
  projectUserMember,
  user,
} from "../../src/db/schema";
import { issueSession } from "../../src/lib/sessions";
import { TestClient } from "../helpers/client";
import type { Harness } from "../helpers/harness";

export const NODE_ID = "00000000-0000-4000-8000-000000000001";

/** One valid page node, for bodies that need `nodesJson`. */
export function sampleNodes(text = "Hello") {
  return [{ id: NODE_ID, type: "Text", props: { children: text } }];
}

/** Inserts a user with a unique username and email, returns its id. */
export async function insertUser(harness: Harness, label: string): Promise<string> {
  const db = getDb(harness.env);
  const id = createId();
  const suffix = id.slice(-10);
  await db.insert(user).values({
    id,
    username: `${label}${suffix}`.slice(0, 30),
    email: `${label}.${suffix}@mantinebuilder.test`,
    passwordHash: "not-used-in-these-tests",
    passwordAlgo: "pbkdf2c-hmac",
    passwordSalt: "AAAAAAAAAAAAAAAAAAAAAA",
    passwordIterations: 10_000,
  });
  return id;
}

/** A TestClient already holding a valid session cookie for `userId`. */
export async function clientFor(harness: Harness, userId: string): Promise<TestClient> {
  const db = getDb(harness.env);
  const { token } = await issueSession(db, { userId, userAgent: "pages-test" });
  const client = new TestClient(harness);
  client.cookies.set("session", token);
  return client;
}

/** Creates a user and an authenticated client in one step. */
export async function actor(harness: Harness, label: string) {
  const userId = await insertUser(harness, label);
  const client = await clientFor(harness, userId);
  return { userId, client };
}

/** Inserts a project with the given memberships. Returns the project id. */
export async function seedProject(
  harness: Harness,
  members: Array<{ userId: string; role: ProjectRole }>,
  name = "Test project",
): Promise<string> {
  const db = getDb(harness.env);
  const projectId = createId();
  await db.insert(project).values({ id: projectId, name });
  for (const member of members) {
    await db.insert(projectUserMember).values({
      id: createId(),
      userId: member.userId,
      projectId,
      role: member.role,
    });
  }
  return projectId;
}

/** Inserts a page directly. Returns the page id. */
export async function seedPage(
  harness: Harness,
  projectId: string,
  options: {
    name?: string;
    nodesJson?: ReturnType<typeof sampleNodes>;
    settings?: object | null;
  } = {},
): Promise<string> {
  const db = getDb(harness.env);
  const pageId = createId();
  await db.insert(page).values({
    id: pageId,
    name: options.name ?? "Home",
    projectId,
    nodesJson: options.nodesJson ?? sampleNodes(),
    settings: options.settings ?? null,
  });
  return pageId;
}

/** Inserts a history row with an explicit timestamp (epoch ms). Returns its id. */
export async function seedHistory(
  harness: Harness,
  pageId: string,
  createdAt: number,
  changeType: "create" | "update" | "restore" | "import" = "update",
  userId: string | null = null,
): Promise<string> {
  const db = getDb(harness.env);
  const id = createId();
  await db.insert(pageHistory).values({
    id,
    pageId,
    userId,
    nodesJson: sampleNodes(`v${createdAt}`),
    settings: null,
    changeType,
    description: null,
    createdAt: new Date(createdAt),
  });
  return id;
}

/** Inserts a preview row directly. */
export async function seedPreview(
  harness: Harness,
  input: {
    createdById: string;
    sourcePageId?: string | null;
    sourceProjectId?: string | null;
    isPublic?: boolean;
    expiresAt?: Date | null;
    createdAt?: Date;
    pageName?: string;
  },
): Promise<string> {
  const db = getDb(harness.env);
  const id = createId();
  await db.insert(pagePreview).values({
    id,
    nodesJson: sampleNodes("preview"),
    pageName: input.pageName ?? "Preview page",
    createdById: input.createdById,
    sourcePageId: input.sourcePageId ?? null,
    sourceProjectId: input.sourceProjectId ?? null,
    isPublic: input.isPublic ?? true,
    expiresAt: input.expiresAt ?? null,
    createdAt: input.createdAt ?? new Date(),
  });
  return id;
}
