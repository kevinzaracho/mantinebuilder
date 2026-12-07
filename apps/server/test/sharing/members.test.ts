import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { project, projectUserMember } from "../../src/db/schema";
import { type Harness, createHarness } from "../helpers/harness";
import { TestClient } from "../helpers/client";
import { seedCast, seedInvitation, type Cast } from "./helpers";

interface MembersBody {
  members: Array<{
    userId: string;
    username: string;
    email: string;
    avatarUrl: string | null;
    role: string;
    joinedAt: string;
  }>;
  invitations: Array<{
    id: string;
    email: string;
    role: string;
    status: string;
    invitedBy: string | null;
    createdAt: string;
    expiresAt: string;
    canManage: boolean;
  }>;
}

async function roleOf(
  harness: Harness,
  projectId: string,
  userId: string,
): Promise<string | undefined> {
  const row = await getDb(harness.env)
    .select({ role: projectUserMember.role, deletedAt: projectUserMember.deletedAt })
    .from(projectUserMember)
    .where(and(eq(projectUserMember.projectId, projectId), eq(projectUserMember.userId, userId)))
    .get();
  return row && row.deletedAt === null ? row.role : undefined;
}

async function ownerCount(harness: Harness, projectId: string): Promise<number> {
  const rows = await getDb(harness.env)
    .select({ id: projectUserMember.id })
    .from(projectUserMember)
    .where(
      and(
        eq(projectUserMember.projectId, projectId),
        eq(projectUserMember.role, "owner"),
        isNull(projectUserMember.deletedAt),
      ),
    );
  return rows.length;
}

describe("GET /api/projects/:projectId/members", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("lists active members owner first, with username, email, avatarUrl, role and joinedAt", async () => {
    const cast = await seedCast(harness, "listMembers");
    const response = await cast.owner.get(`/api/projects/${cast.projectId}/members`);
    const body = await cast.owner.json<MembersBody>(response);

    expect(response.status).toBe(200);
    expect(body.members.map((member) => member.role)).toEqual(["owner", "editor", "viewer"]);
    expect(body.members[0]).toEqual({
      userId: cast.ownerId,
      username: "listMembersOwner",
      email: "listMembersOwner@mantinebuilder.test",
      avatarUrl: null,
      role: "owner",
      joinedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
  });

  it("lets viewers see members but returns no invitations to them", async () => {
    const cast = await seedCast(harness, "viewerSees");
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "later@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    const body = await cast.viewer.json<MembersBody>(
      await cast.viewer.get(`/api/projects/${cast.projectId}/members`),
    );

    expect(body.members).toHaveLength(3);
    expect(body.invitations).toEqual([]);
  });

  it("returns open invitations to owners and editors, with canManage set per caller", async () => {
    const cast = await seedCast(harness, "invitesSeen");
    const ownersInvite = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "a@mantinebuilder.test",
      role: "editor",
      invitedById: cast.ownerId,
    });
    const editorsInvite = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "b@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.editorId,
    });
    const othersInvite = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "c@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    const asOwner = await cast.owner.json<MembersBody>(
      await cast.owner.get(`/api/projects/${cast.projectId}/members`),
    );
    expect(asOwner.invitations.map((item) => item.id).sort()).toEqual(
      [ownersInvite.id, editorsInvite.id, othersInvite.id].sort(),
    );
    expect(asOwner.invitations.every((item) => item.canManage)).toBe(true);
    expect(asOwner.invitations.find((item) => item.id === editorsInvite.id)?.invitedBy).toBe(
      "invitesSeenEditor",
    );

    const asEditor = await cast.editor.json<MembersBody>(
      await cast.editor.get(`/api/projects/${cast.projectId}/members`),
    );
    const byId = new Map(asEditor.invitations.map((item) => [item.id, item]));
    expect(byId.size).toBe(3);
    expect(byId.get(editorsInvite.id)?.canManage).toBe(true);
    expect(byId.get(othersInvite.id)?.canManage).toBe(false);
    expect(byId.get(ownersInvite.id)?.canManage).toBe(false);
  });

  it("hides accepted and revoked invitations and marks lapsed ones as expired", async () => {
    const cast = await seedCast(harness, "invitesFiltered");
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "accepted@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      acceptedAt: new Date(),
    });
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "revoked@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      revokedAt: new Date(),
    });
    const lapsed = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "lapsed@mantinebuilder.test",
      role: "editor",
      invitedById: cast.ownerId,
      expiresAt: new Date(Date.now() - 60_000),
    });

    const body = await cast.owner.json<MembersBody>(
      await cast.owner.get(`/api/projects/${cast.projectId}/members`),
    );

    expect(body.invitations).toHaveLength(1);
    expect(body.invitations[0]?.id).toBe(lapsed.id);
    expect(body.invitations[0]?.status).toBe("expired");
  });

  it("omits members who were removed", async () => {
    const cast = await seedCast(harness, "removedHidden");
    await cast.owner.delete(`/api/projects/${cast.projectId}/members/${cast.viewerId}`);

    const body = await cast.owner.json<MembersBody>(
      await cast.owner.get(`/api/projects/${cast.projectId}/members`),
    );
    expect(body.members.map((member) => member.userId)).not.toContain(cast.viewerId);
  });

  it("answers 403 to non-members, 401 to anonymous callers, and 403 once the project is deleted", async () => {
    const cast = await seedCast(harness, "memberGuards");
    const stranger = await cast.stranger.get(`/api/projects/${cast.projectId}/members`);
    expect(stranger.status).toBe(403);
    expect(await cast.stranger.json(stranger)).toEqual({
      error: true,
      message: "Not a member of this project",
    });

    const anon = new TestClient(harness);
    const anonymousResponse = await anon.get(`/api/projects/${cast.projectId}/members`);
    expect(anonymousResponse.status).toBe(401);
    expect(await anon.json(anonymousResponse)).toEqual({ error: true, message: "Unauthorized" });

    await getDb(harness.env)
      .update(project)
      .set({ deletedAt: new Date() })
      .where(eq(project.id, cast.projectId));
    const deleted = await cast.owner.get(`/api/projects/${cast.projectId}/members`);
    expect(deleted.status).toBe(404);
    expect(await cast.owner.json(deleted)).toEqual({ error: true, message: "Project not found" });
  });
});

describe("PATCH /api/projects/:projectId/members/:userId", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  const patchRole = (client: TestClient, cast: Cast, userId: string, role: unknown) =>
    client.patch(`/api/projects/${cast.projectId}/members/${userId}`, { role });

  it("lets the owner change an editor to viewer and back", async () => {
    const cast = await seedCast(harness, "patchOwner");

    const down = await patchRole(cast.owner, cast, cast.editorId, "viewer");
    expect(down.status).toBe(200);
    expect(await cast.owner.json(down)).toEqual({ userId: cast.editorId, role: "viewer" });
    expect(await roleOf(harness, cast.projectId, cast.editorId)).toBe("viewer");

    const up = await patchRole(cast.owner, cast, cast.viewerId, "editor");
    expect(up.status).toBe(200);
    expect(await roleOf(harness, cast.projectId, cast.viewerId)).toBe("editor");
  });

  it("refuses editors, viewers and non-members with the role or membership message", async () => {
    const cast = await seedCast(harness, "patchRefused");

    const editor = await patchRole(cast.editor, cast, cast.viewerId, "editor");
    expect(editor.status).toBe(403);
    expect(await cast.editor.json(editor)).toEqual({ error: true, message: "Requires owner role" });

    const viewer = await patchRole(cast.viewer, cast, cast.editorId, "viewer");
    expect(viewer.status).toBe(403);
    expect(await cast.viewer.json(viewer)).toEqual({ error: true, message: "Requires owner role" });

    const stranger = await patchRole(cast.stranger, cast, cast.viewerId, "editor");
    expect(stranger.status).toBe(403);
    expect(await cast.stranger.json(stranger)).toEqual({
      error: true,
      message: "Not a member of this project",
    });

    expect(await roleOf(harness, cast.projectId, cast.viewerId)).toBe("viewer");
  });

  it("answers 401 to anonymous callers", async () => {
    const cast = await seedCast(harness, "patchAnon");
    const anon = new TestClient(harness);
    const response = await patchRole(anon, cast, cast.viewerId, "editor");
    expect(response.status).toBe(401);
  });

  it("refuses to change the owner's own role, which needs a transfer instead", async () => {
    const cast = await seedCast(harness, "patchSelf");
    const response = await patchRole(cast.owner, cast, cast.ownerId, "viewer");

    expect(response.status).toBe(400);
    expect(await cast.owner.json<{ message: string }>(response)).toEqual({
      error: true,
      message: "Owners cannot change their own role. Transfer ownership instead.",
    });
    expect(await roleOf(harness, cast.projectId, cast.ownerId)).toBe("owner");
  });

  it("rejects owner or unknown roles with 400 and unknown members with 404", async () => {
    const cast = await seedCast(harness, "patchInvalid");

    expect((await patchRole(cast.owner, cast, cast.editorId, "owner")).status).toBe(400);
    expect((await patchRole(cast.owner, cast, cast.editorId, "admin")).status).toBe(400);

    const missing = await patchRole(cast.owner, cast, "cnotamemberatall0000000", "viewer");
    expect(missing.status).toBe(404);
    expect(await cast.owner.json(missing)).toEqual({ error: true, message: "Member not found" });
  });
});

describe("DELETE /api/projects/:projectId/members/:userId", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  const remove = (client: TestClient, cast: Cast, userId: string) =>
    client.delete(`/api/projects/${cast.projectId}/members/${userId}`);

  it("lets the owner remove an editor, who then loses access to the project", async () => {
    const cast = await seedCast(harness, "removeByOwner");

    const response = await remove(cast.owner, cast, cast.editorId);
    expect(response.status).toBe(204);
    expect(await roleOf(harness, cast.projectId, cast.editorId)).toBeUndefined();

    const after = await cast.editor.get(`/api/projects/${cast.projectId}/members`);
    expect(after.status).toBe(403);
    const listed = await cast.editor.json<Array<{ id: string }>>(
      await cast.editor.get("/api/projects/list"),
    );
    expect(listed.map((item) => item.id)).not.toContain(cast.projectId);
  });

  it("lets a member leave on their own, for editors and viewers", async () => {
    const cast = await seedCast(harness, "selfLeave");

    expect((await remove(cast.viewer, cast, cast.viewerId)).status).toBe(204);
    expect((await remove(cast.editor, cast, cast.editorId)).status).toBe(204);
    expect(await roleOf(harness, cast.projectId, cast.viewerId)).toBeUndefined();
    expect(await roleOf(harness, cast.projectId, cast.editorId)).toBeUndefined();
  });

  it("refuses editors and viewers who try to remove someone else, with 403 Requires owner role", async () => {
    const cast = await seedCast(harness, "removeRefused");

    const editor = await remove(cast.editor, cast, cast.viewerId);
    expect(editor.status).toBe(403);
    expect(await cast.editor.json(editor)).toEqual({ error: true, message: "Requires owner role" });

    const viewer = await remove(cast.viewer, cast, cast.editorId);
    expect(viewer.status).toBe(403);
    expect(await cast.viewer.json(viewer)).toEqual({ error: true, message: "Requires owner role" });

    expect(await roleOf(harness, cast.projectId, cast.viewerId)).toBe("viewer");
    expect(await roleOf(harness, cast.projectId, cast.editorId)).toBe("editor");
  });

  it("stops the owner from leaving until ownership is transferred", async () => {
    const cast = await seedCast(harness, "ownerLeave");

    const response = await remove(cast.owner, cast, cast.ownerId);
    expect(response.status).toBe(400);
    expect(await cast.owner.json(response)).toEqual({
      error: true,
      message: "Transfer ownership before leaving this project",
    });
    expect(await roleOf(harness, cast.projectId, cast.ownerId)).toBe("owner");
  });

  it("answers 404 for unknown or already removed members, 403 to non-members, 401 to anonymous", async () => {
    const cast = await seedCast(harness, "removeGuards");

    const unknown = await remove(cast.owner, cast, "cnotamemberatall0000000");
    expect(unknown.status).toBe(404);
    expect(await cast.owner.json(unknown)).toEqual({ error: true, message: "Member not found" });

    expect((await remove(cast.owner, cast, cast.viewerId)).status).toBe(204);
    expect((await remove(cast.owner, cast, cast.viewerId)).status).toBe(404);

    const stranger = await remove(cast.stranger, cast, cast.editorId);
    expect(stranger.status).toBe(403);
    expect(await cast.stranger.json(stranger)).toEqual({
      error: true,
      message: "Not a member of this project",
    });

    const anon = new TestClient(harness);
    expect((await remove(anon, cast, cast.editorId)).status).toBe(401);
  });
});

describe("POST /api/projects/:projectId/transfer-ownership", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  const transfer = (client: TestClient, cast: Cast, userId: unknown) =>
    client.post(`/api/projects/${cast.projectId}/transfer-ownership`, { userId });

  it("makes the target owner and the previous owner an editor, leaving exactly one owner", async () => {
    const cast = await seedCast(harness, "transferOk");

    const response = await transfer(cast.owner, cast, cast.editorId);
    expect(response.status).toBe(200);
    expect(await cast.owner.json(response)).toEqual({
      projectId: cast.projectId,
      ownerId: cast.editorId,
    });

    expect(await roleOf(harness, cast.projectId, cast.editorId)).toBe("owner");
    expect(await roleOf(harness, cast.projectId, cast.ownerId)).toBe("editor");
    expect(await ownerCount(harness, cast.projectId)).toBe(1);

    // The new owner has full rights: removing a member is allowed.
    const removal = await cast.editor.delete(
      `/api/projects/${cast.projectId}/members/${cast.viewerId}`,
    );
    expect(removal.status).toBe(204);
  });

  it("accepts a viewer as the new owner", async () => {
    const cast = await seedCast(harness, "transferViewer");

    expect((await transfer(cast.owner, cast, cast.viewerId)).status).toBe(200);
    expect(await roleOf(harness, cast.projectId, cast.viewerId)).toBe("owner");
    expect(await ownerCount(harness, cast.projectId)).toBe(1);
  });

  it("refuses editors, viewers, non-members and anonymous callers", async () => {
    const cast = await seedCast(harness, "transferRefused");

    const editor = await transfer(cast.editor, cast, cast.viewerId);
    expect(editor.status).toBe(403);
    expect(await cast.editor.json(editor)).toEqual({ error: true, message: "Requires owner role" });

    const viewer = await transfer(cast.viewer, cast, cast.editorId);
    expect(viewer.status).toBe(403);

    const stranger = await transfer(cast.stranger, cast, cast.editorId);
    expect(stranger.status).toBe(403);

    const anon = new TestClient(harness);
    expect((await transfer(anon, cast, cast.editorId)).status).toBe(401);

    expect(await roleOf(harness, cast.projectId, cast.ownerId)).toBe("owner");
  });

  it("answers 404 and changes nothing when the target is not a member", async () => {
    const cast = await seedCast(harness, "transferNonMember");

    const response = await transfer(cast.owner, cast, cast.strangerId);
    expect(response.status).toBe(404);
    expect(await cast.owner.json(response)).toEqual({ error: true, message: "Member not found" });

    expect(await roleOf(harness, cast.projectId, cast.ownerId)).toBe("owner");
    expect(await roleOf(harness, cast.projectId, cast.editorId)).toBe("editor");
    expect(await ownerCount(harness, cast.projectId)).toBe(1);
  });

  it("answers 404 for a target who already left, with nothing changed", async () => {
    const cast = await seedCast(harness, "transferLeft");
    await cast.viewer.delete(`/api/projects/${cast.projectId}/members/${cast.viewerId}`);

    const response = await transfer(cast.owner, cast, cast.viewerId);
    expect(response.status).toBe(404);
    expect(await roleOf(harness, cast.projectId, cast.ownerId)).toBe("owner");
    expect(await ownerCount(harness, cast.projectId)).toBe(1);
  });

  it("refuses transfers to yourself and invalid bodies", async () => {
    const cast = await seedCast(harness, "transferBad");

    const self = await transfer(cast.owner, cast, cast.ownerId);
    expect(self.status).toBe(400);
    expect(await cast.owner.json(self)).toEqual({
      error: true,
      message: "You already own this project",
    });

    const invalid = await transfer(cast.owner, cast, "");
    expect(invalid.status).toBe(400);
    expect(await cast.owner.json<{ message: string }>(invalid)).toMatchObject({
      message: "Invalid request data",
    });
    expect(await ownerCount(harness, cast.projectId)).toBe(1);
  });
});
