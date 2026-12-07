import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { project, projectUserMember, user } from "../../src/db/schema";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { type Account, loginKey, scalar, signUpAndConfirm } from "./flows";

const DAY = 24 * 60 * 60 * 1000;

/** Creates an account and signs it in (sign-up confirm sets the session cookie). */
async function newUser(harness: Harness) {
  const client = new TestClient(harness);
  const account = await signUpAndConfirm(client);
  const id = await scalar<string>(harness, "SELECT id FROM User WHERE email = ?", account.email);
  return { client, account, id: id ?? "" };
}

/** Adds a membership with an explicit creation time, so the "longest-standing" order is set. */
async function addMember(
  harness: Harness,
  projectId: string,
  userId: string,
  role: "owner" | "editor" | "viewer",
  createdAt: number,
) {
  await getDb(harness.env)
    .insert(projectUserMember)
    .values({ id: createId(), userId, projectId, role, createdAt: new Date(createdAt) });
}

async function memberRow(harness: Harness, projectId: string, userId: string) {
  const rows = await getDb(harness.env)
    .select({
      userId: projectUserMember.userId,
      role: projectUserMember.role,
      deletedAt: projectUserMember.deletedAt,
    })
    .from(projectUserMember)
    .where(eq(projectUserMember.projectId, projectId))
    .all();
  return rows.find((row) => row.userId === userId) ?? null;
}

async function projectRow(harness: Harness, projectId: string) {
  return getDb(harness.env)
    .select({ deletedAt: project.deletedAt })
    .from(project)
    .where(eq(project.id, projectId))
    .get();
}

async function deleteAccount(client: TestClient, account: Account) {
  return client.post("/api/auth/delete-account", {
    passwordKey: await loginKey(client, account.email, account.password),
    confirmText: "DELETE",
  });
}

/** Creates a project through the API, so the owner's membership is the real one. */
async function createProject(client: TestClient, name: string): Promise<string> {
  const response = await client.post("/api/projects/new", { name });
  const body = await client.json<{ id: string }>(response);
  return body.id;
}

describe("deleting an account that owns projects", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("hands the project to the longest-standing editor and keeps the project", async () => {
    const owner = await newUser(harness);
    const projectId = await createProject(owner.client, "Handed over");
    const late = await newUser(harness);
    const early = await newUser(harness);
    const viewer = await newUser(harness);
    await addMember(harness, projectId, late.id, "editor", 3 * DAY);
    await addMember(harness, projectId, early.id, "editor", 1 * DAY);
    await addMember(harness, projectId, viewer.id, "viewer", 0);

    const response = await deleteAccount(owner.client, owner.account);
    expect(response.status).toBe(200);

    expect((await memberRow(harness, projectId, early.id))?.role).toBe("owner");
    expect((await memberRow(harness, projectId, late.id))?.role).toBe("editor");
    expect((await memberRow(harness, projectId, viewer.id))?.role).toBe("viewer");
    expect((await memberRow(harness, projectId, owner.id))?.deletedAt).not.toBeNull();
    expect((await projectRow(harness, projectId))?.deletedAt).toBeNull();
  });

  it("skips editors whose account has been deleted", async () => {
    const owner = await newUser(harness);
    const projectId = await createProject(owner.client, "Skip deleted");
    const gone = await newUser(harness);
    const next = await newUser(harness);
    await addMember(harness, projectId, gone.id, "editor", 1 * DAY);
    await addMember(harness, projectId, next.id, "editor", 2 * DAY);
    await getDb(harness.env)
      .update(user)
      .set({ deletedAt: new Date() })
      .where(eq(user.id, gone.id));

    expect((await deleteAccount(owner.client, owner.account)).status).toBe(200);

    expect((await memberRow(harness, projectId, next.id))?.role).toBe("owner");
    expect((await memberRow(harness, projectId, gone.id))?.role).toBe("editor");
  });

  it("soft-deletes the project when only viewers are left", async () => {
    const owner = await newUser(harness);
    const projectId = await createProject(owner.client, "Viewers only");
    const viewer = await newUser(harness);
    await addMember(harness, projectId, viewer.id, "viewer", 1 * DAY);

    expect((await deleteAccount(owner.client, owner.account)).status).toBe(200);

    expect((await projectRow(harness, projectId))?.deletedAt).not.toBeNull();
    expect((await memberRow(harness, projectId, viewer.id))?.role).toBe("viewer");
  });

  it("keeps the project with its remaining owner and promotes no one", async () => {
    const owner = await newUser(harness);
    const projectId = await createProject(owner.client, "Co-owned");
    const coOwner = await newUser(harness);
    const editor = await newUser(harness);
    await addMember(harness, projectId, coOwner.id, "owner", 1 * DAY);
    await addMember(harness, projectId, editor.id, "editor", 0);

    expect((await deleteAccount(owner.client, owner.account)).status).toBe(200);

    expect((await projectRow(harness, projectId))?.deletedAt).toBeNull();
    expect((await memberRow(harness, projectId, coOwner.id))?.role).toBe("owner");
    expect((await memberRow(harness, projectId, editor.id))?.role).toBe("editor");
    expect((await memberRow(harness, projectId, owner.id))?.deletedAt).not.toBeNull();
  });

  it("leaves projects the account only belongs to as they are", async () => {
    const owner = await newUser(harness);
    const otherOwner = await newUser(harness);
    const projectId = await createProject(otherOwner.client, "Not mine");
    await addMember(harness, projectId, owner.id, "editor", 1 * DAY);

    expect((await deleteAccount(owner.client, owner.account)).status).toBe(200);

    expect((await projectRow(harness, projectId))?.deletedAt).toBeNull();
    expect((await memberRow(harness, projectId, owner.id))?.role).toBe("editor");
    expect((await memberRow(harness, projectId, owner.id))?.deletedAt).toBeNull();
  });
});

describe("account deletion tells the rooms of the projects it changed", () => {
  it("sends one members-changed notice per owned project", async () => {
    const notices: Array<{ projectId: string; event: { kind: string } }> = [];
    const namespace = {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (_url: string, init: { body: string }) => {
          notices.push(JSON.parse(init.body));
          return new Response(null, { status: 204 });
        },
      }),
    };
    const harness = await createHarness({ ROOMS: namespace as never });
    try {
      const owner = await newUser(harness);
      const handed = await createProject(owner.client, "Handed");
      const deleted = await createProject(owner.client, "Deleted");
      const editor = await newUser(harness);
      await addMember(harness, handed, editor.id, "editor", 1 * DAY);

      expect((await deleteAccount(owner.client, owner.account)).status).toBe(200);

      await vi.waitFor(() => expect(notices).toHaveLength(2));
      expect(notices.map((notice) => notice.projectId).sort()).toEqual([handed, deleted].sort());
      expect(notices.every((notice) => notice.event.kind === "members-changed")).toBe(true);
      expect((await projectRow(harness, deleted))?.deletedAt).not.toBeNull();
    } finally {
      await harness.close();
    }
  });
});
