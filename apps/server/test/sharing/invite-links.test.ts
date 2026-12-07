import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { project, projectUserMember, user } from "../../src/db/schema";
import { clientFor, seedProject, seedUser } from "../projects/fixtures";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { type Cast, seedCast, seedInvitation } from "./helpers";

interface PreviewBody {
  status: string;
  projectName: string;
  inviter: { name: string | null; avatarUrl: string | null };
  role: string;
  email: string;
}

interface MyInvitationBody {
  id: string;
  projectId: string;
  projectName: string;
  role: string;
  inviter: { name: string | null; avatarUrl: string | null };
  createdAt: string;
  expiresAt: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** A signed-in account whose email is set exactly (mixed case included). */
async function accountWithEmail(
  harness: Harness,
  username: string,
  email: string,
): Promise<TestClient> {
  const id = await seedUser(harness, username);
  await getDb(harness.env).update(user).set({ email }).where(eq(user.id, id));
  return clientFor(harness, id);
}

async function userIdByEmail(harness: Harness, email: string): Promise<string> {
  const row = await harness.env.DB.prepare('SELECT id FROM "User" WHERE lower(email) = lower(?)')
    .bind(email)
    .first<{ id: string }>();
  if (!row) {
    throw new Error(`No user with email ${email}`);
  }
  return row.id;
}

/** The membership row (including a soft-deleted one) of a user in a project. */
async function membershipRow(
  harness: Harness,
  projectId: string,
  userId: string,
): Promise<{ role: string; deleted: boolean } | undefined> {
  const row = await harness.env.DB.prepare(
    'SELECT role, deletedAt FROM "ProjectUserMember" WHERE projectId = ? AND userId = ?',
  )
    .bind(projectId, userId)
    .first<{ role: string; deletedAt: number | null }>();
  return row ? { role: row.role, deleted: row.deletedAt !== null } : undefined;
}

async function addMember(
  harness: Harness,
  projectId: string,
  userId: string,
  role: "editor" | "viewer",
) {
  await getDb(harness.env)
    .insert(projectUserMember)
    .values({ id: createId(), userId, projectId, role });
}

describe("GET /api/invitations/:token (public preview)", () => {
  let harness: Harness;
  let cast: Cast;

  beforeAll(async () => {
    harness = await createHarness();
    cast = await seedCast(harness, "preview");
  });

  afterAll(async () => {
    await harness.close();
  });

  it("answers anonymous callers with only the preview fields", async () => {
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "preview-pending@mantinebuilder.test",
      role: "editor",
      invitedById: cast.ownerId,
    });
    const anon = new TestClient(harness);

    const response = await anon.get(`/api/invitations/${invitation.token}`);
    expect(response.status).toBe(200);
    const body = await anon.json<PreviewBody>(response);
    expect(body).toEqual({
      status: "pending",
      projectName: "preview project",
      inviter: { name: "previewOwner", avatarUrl: null },
      role: "editor",
      email: "preview-pending@mantinebuilder.test",
    });
    expect(Object.keys(body).sort()).toEqual(["email", "inviter", "projectName", "role", "status"]);
  });

  it("reports accepted, revoked and expired invitations by status", async () => {
    const accepted = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "preview-accepted@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      acceptedAt: new Date(),
    });
    const revoked = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "preview-revoked@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      revokedAt: new Date(),
    });
    const expired = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "preview-expired@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      expiresAt: new Date(Date.now() - 1000),
    });

    const statusOf = async (token: string) =>
      (await cast.stranger.json<PreviewBody>(await cast.stranger.get(`/api/invitations/${token}`)))
        .status;

    expect(await statusOf(accepted.token)).toBe("accepted");
    expect(await statusOf(revoked.token)).toBe("revoked");
    expect(await statusOf(expired.token)).toBe("expired");
  });

  it("answers 404 for unknown tokens and for invitations whose project was deleted", async () => {
    const deletedProject = await seedProject(harness, "Gone", [
      { userId: cast.ownerId, role: "owner" },
    ]);
    const gone = await seedInvitation(harness, {
      projectId: deletedProject,
      email: "gone@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    await getDb(harness.env)
      .update(project)
      .set({ deletedAt: new Date() })
      .where(eq(project.id, deletedProject));

    const anon = new TestClient(harness);
    const unknown = await anon.get("/api/invitations/not-a-real-token");
    expect(unknown.status).toBe(404);
    expect(await anon.json(unknown)).toEqual({ error: true, message: "Invitation not found" });
    expect((await anon.get(`/api/invitations/${gone.token}`)).status).toBe(404);
  });
});

describe("POST /api/invitations/:token/accept", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("creates the membership with the invited role and drops the invitation from the open list", async () => {
    const cast = await seedCast(harness, "acceptNew");
    const invitee = await accountWithEmail(
      harness,
      "acceptNewInvitee",
      "acceptnew@mantinebuilder.test",
    );
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "acceptnew@mantinebuilder.test",
      role: "editor",
      invitedById: cast.ownerId,
    });

    const response = await invitee.post(`/api/invitations/${invitation.token}/accept`);
    expect(response.status).toBe(200);
    expect(await invitee.json(response)).toEqual({ projectId: cast.projectId, role: "editor" });

    const body = await cast.owner.json<{
      members: Array<{ username: string; role: string }>;
      invitations: Array<{ id: string }>;
    }>(await cast.owner.get(`/api/projects/${cast.projectId}/members`));
    expect(body.members).toContainEqual(
      expect.objectContaining({ username: "acceptNewInvitee", role: "editor" }),
    );
    expect(body.invitations.map((item) => item.id)).not.toContain(invitation.id);
  });

  it("matches the account email case-insensitively", async () => {
    const cast = await seedCast(harness, "acceptCase");
    const invitee = await accountWithEmail(
      harness,
      "acceptCaseInvitee",
      "Mixed.Case@MantineBuilder.test",
    );
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "mixed.case@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    expect((await invitee.post(`/api/invitations/${invitation.token}/accept`)).status).toBe(200);
  });

  it("raises an existing viewer to the invited editor", async () => {
    const cast = await seedCast(harness, "acceptUpgrade");
    const email = "acceptupgrade-viewer@mantinebuilder.test";
    const invitee = await accountWithEmail(harness, "acceptUpgradeInvitee", email);
    const userId = await userIdByEmail(harness, email);
    await addMember(harness, cast.projectId, userId, "viewer");
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email,
      role: "editor",
      invitedById: cast.ownerId,
    });

    expect(
      await invitee.json(await invitee.post(`/api/invitations/${invitation.token}/accept`)),
    ).toEqual({
      projectId: cast.projectId,
      role: "editor",
    });
    expect((await membershipRow(harness, cast.projectId, userId))?.role).toBe("editor");
  });

  it("never lowers an existing editor who accepts a viewer invitation", async () => {
    const cast = await seedCast(harness, "acceptKeep");
    const email = "acceptkeep-editor@mantinebuilder.test";
    const invitee = await accountWithEmail(harness, "acceptKeepInvitee", email);
    const userId = await userIdByEmail(harness, email);
    await addMember(harness, cast.projectId, userId, "editor");
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email,
      role: "viewer",
      invitedById: cast.ownerId,
    });

    const response = await invitee.post(`/api/invitations/${invitation.token}/accept`);
    expect(await invitee.json(response)).toEqual({ projectId: cast.projectId, role: "editor" });
    expect((await membershipRow(harness, cast.projectId, userId))?.role).toBe("editor");
  });

  it("is idempotent for the member who already accepted, and refuses other accounts with 403", async () => {
    const cast = await seedCast(harness, "acceptTwice");
    const invitee = await accountWithEmail(
      harness,
      "acceptTwiceInvitee",
      "accepttwice@mantinebuilder.test",
    );
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "accepttwice@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    expect((await invitee.post(`/api/invitations/${invitation.token}/accept`)).status).toBe(200);
    expect((await invitee.post(`/api/invitations/${invitation.token}/accept`)).status).toBe(200);

    const other = await accountWithEmail(
      harness,
      "acceptTwiceOther",
      "other-accept@mantinebuilder.test",
    );
    const stolen = await other.post(`/api/invitations/${invitation.token}/accept`);
    expect(stolen.status).toBe(403);
    expect(await other.json(stolen)).toEqual({
      error: true,
      message: "This invitation was sent to a different email address",
    });
  });

  it("answers 410 for revoked and expired invitations, and 401 for anonymous callers", async () => {
    const cast = await seedCast(harness, "acceptClosed");
    const invitee = await accountWithEmail(
      harness,
      "acceptClosedInvitee",
      "acceptclosed@mantinebuilder.test",
    );
    const revoked = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "acceptclosed@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      revokedAt: new Date(),
    });
    const expired = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "acceptclosed@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      expiresAt: new Date(Date.now() - 1000),
    });

    const revokedResponse = await invitee.post(`/api/invitations/${revoked.token}/accept`);
    expect(revokedResponse.status).toBe(410);
    expect(await invitee.json(revokedResponse)).toEqual({
      error: true,
      message: "This invitation was revoked",
    });

    const expiredResponse = await invitee.post(`/api/invitations/${expired.token}/accept`);
    expect(expiredResponse.status).toBe(410);
    expect(await invitee.json(expiredResponse)).toEqual({
      error: true,
      message: "This invitation has expired",
    });

    const anon = new TestClient(harness);
    const anonResponse = await anon.post(`/api/invitations/${revoked.token}/accept`);
    expect(anonResponse.status).toBe(401);
    expect(await anon.json(anonResponse)).toEqual({ error: true, message: "Unauthorized" });
  });

  it("answers 404 for an unknown token and 409 when a non-member tries a link already used", async () => {
    const cast = await seedCast(harness, "acceptUnknown");
    const invitee = await accountWithEmail(
      harness,
      "acceptUnknownInvitee",
      "acceptunknown@mantinebuilder.test",
    );

    const unknown = await invitee.post("/api/invitations/not-a-real-token/accept");
    expect(unknown.status).toBe(404);

    const used = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "acceptunknown@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      acceptedAt: new Date(),
    });
    const response = await invitee.post(`/api/invitations/${used.token}/accept`);
    expect(response.status).toBe(409);
    expect(await invitee.json(response)).toEqual({
      error: true,
      message: "This invitation has already been accepted",
    });
  });

  it("re-activates a member who left, at the invited role", async () => {
    const cast = await seedCast(harness, "acceptRejoin");
    await getDb(harness.env)
      .update(user)
      .set({ email: "acceptrejoin-viewer@mantinebuilder.test" })
      .where(eq(user.id, cast.viewerId));
    expect(
      (await cast.owner.delete(`/api/projects/${cast.projectId}/members/${cast.viewerId}`)).status,
    ).toBe(204);

    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "acceptrejoin-viewer@mantinebuilder.test",
      role: "editor",
      invitedById: cast.ownerId,
    });
    const response = await cast.viewer.post(`/api/invitations/${invitation.token}/accept`);

    expect(response.status).toBe(200);
    expect(await cast.viewer.json(response)).toEqual({ projectId: cast.projectId, role: "editor" });
    expect(await membershipRow(harness, cast.projectId, cast.viewerId)).toEqual({
      role: "editor",
      deleted: false,
    });
  });
});

describe("POST /api/invitations/:token/decline", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("marks the invitation revoked, so the link can no longer be accepted", async () => {
    const cast = await seedCast(harness, "declineOk");
    const invitee = await accountWithEmail(
      harness,
      "declineOkInvitee",
      "decline-ok@mantinebuilder.test",
    );
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "decline-ok@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    const response = await invitee.post(`/api/invitations/${invitation.token}/decline`);
    expect(response.status).toBe(200);
    expect(await invitee.json(response)).toEqual({ success: true });

    const preview = await invitee.json<PreviewBody>(
      await invitee.get(`/api/invitations/${invitation.token}`),
    );
    expect(preview.status).toBe("revoked");
    expect((await invitee.post(`/api/invitations/${invitation.token}/accept`)).status).toBe(410);
    expect((await invitee.post(`/api/invitations/${invitation.token}/decline`)).status).toBe(200);
  });

  it("refuses other accounts with 403, accepted invitations with 409, and anonymous callers with 401", async () => {
    const cast = await seedCast(harness, "declineRefused");
    const invitee = await accountWithEmail(
      harness,
      "declineRefusedInvitee",
      "decline-refused@mantinebuilder.test",
    );
    const open = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "decline-refused@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    const accepted = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "decline-refused@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      acceptedAt: new Date(),
    });

    expect((await cast.stranger.post(`/api/invitations/${open.token}/decline`)).status).toBe(403);
    expect((await invitee.post(`/api/invitations/${accepted.token}/decline`)).status).toBe(409);
    expect(
      (await new TestClient(harness).post(`/api/invitations/${open.token}/decline`)).status,
    ).toBe(401);
  });
});

describe("GET /api/invitations (signed-in user's pending invitations)", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("lists only open, unexpired invitations addressed to the caller's email, case-insensitively", async () => {
    const cast = await seedCast(harness, "mineList");
    const invitee = await accountWithEmail(
      harness,
      "mineListInvitee",
      "Mine.List@MantineBuilder.test",
    );
    const pending = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "mine.list@mantinebuilder.test",
      role: "editor",
      invitedById: cast.ownerId,
    });
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "mine.list@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      revokedAt: new Date(),
    });
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "mine.list@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      acceptedAt: new Date(),
    });
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "mine.list@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      expiresAt: new Date(Date.now() - DAY_MS),
    });
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "someone-else@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    const response = await invitee.get("/api/invitations");
    expect(response.status).toBe(200);
    const list = await invitee.json<MyInvitationBody[]>(response);

    expect(list).toEqual([
      {
        id: pending.id,
        projectId: cast.projectId,
        projectName: "mineList project",
        role: "editor",
        inviter: { name: "mineListOwner", avatarUrl: null },
        createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        expiresAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      },
    ]);
    expect(Object.keys(list[0] ?? {})).not.toContain("token");
    expect(Object.keys(list[0] ?? {})).not.toContain("tokenHash");
  });

  it("hides invitations to projects the caller already belongs to, and to deleted projects", async () => {
    const cast = await seedCast(harness, "mineHidden");
    const member = await accountWithEmail(
      harness,
      "mineHiddenMember",
      "mine.hidden@mantinebuilder.test",
    );
    await addMember(
      harness,
      cast.projectId,
      await userIdByEmail(harness, "mine.hidden@mantinebuilder.test"),
      "viewer",
    );
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "mine.hidden@mantinebuilder.test",
      role: "editor",
      invitedById: cast.ownerId,
    });
    const deleted = await seedProject(harness, "Deleted sharing", [
      { userId: cast.ownerId, role: "owner" },
    ]);
    await seedInvitation(harness, {
      projectId: deleted,
      email: "mine.hidden@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    await getDb(harness.env)
      .update(project)
      .set({ deletedAt: new Date() })
      .where(eq(project.id, deleted));

    expect(await member.json(await member.get("/api/invitations"))).toEqual([]);
  });

  it("answers 401 to anonymous callers", async () => {
    const anon = new TestClient(harness);
    const response = await anon.get("/api/invitations");
    expect(response.status).toBe(401);
    expect(await anon.json(response)).toEqual({ error: true, message: "Unauthorized" });
  });
});

describe("by-id accept and decline (start page)", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("accepts an invitation listed for the caller, without its token", async () => {
    const cast = await seedCast(harness, "byIdAccept");
    const invitee = await accountWithEmail(
      harness,
      "byIdAcceptInvitee",
      "byidaccept@mantinebuilder.test",
    );
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "byidaccept@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    const response = await invitee.post(`/api/invitations/by-id/${invitation.id}/accept`);
    expect(response.status).toBe(200);
    expect(await invitee.json(response)).toEqual({ projectId: cast.projectId, role: "viewer" });
  });

  it("declines by id, refuses other accounts, answers 401 anonymously and 404 for unknown ids", async () => {
    const cast = await seedCast(harness, "byIdDecline");
    const invitee = await accountWithEmail(
      harness,
      "byIdDeclineInvitee",
      "byiddecline@mantinebuilder.test",
    );
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "byiddecline@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    expect(
      (await cast.stranger.post(`/api/invitations/by-id/${invitation.id}/decline`)).status,
    ).toBe(403);
    expect(
      (await new TestClient(harness).post(`/api/invitations/by-id/${invitation.id}/decline`))
        .status,
    ).toBe(401);
    expect(
      (await invitee.post("/api/invitations/by-id/cnotaninvitationatall000/decline")).status,
    ).toBe(404);

    expect((await invitee.post(`/api/invitations/by-id/${invitation.id}/decline`)).status).toBe(
      200,
    );
    expect((await invitee.post(`/api/invitations/by-id/${invitation.id}/accept`)).status).toBe(410);
  });
});
