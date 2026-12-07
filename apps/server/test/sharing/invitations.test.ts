import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { rateLimitCounter, user } from "../../src/db/schema";
import { inviteQuotaKey } from "../../src/routes/sharing/quota";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { seedUser } from "../projects/fixtures";
import {
  type Cast,
  capturedEmails,
  newTokenSince,
  seedCast,
  seedInvitation,
  tokensSentTo,
} from "./helpers";

interface CreateBody {
  invited: Array<{ id: string; email: string; role: string; expiresAt: string }>;
  skipped: Array<{ email: string; reason: string }>;
}

interface PreviewBody {
  status: string;
  projectName: string;
  inviter: { name: string | null; avatarUrl: string | null };
  role: string;
  email: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

async function previewStatus(client: TestClient, token: string): Promise<number> {
  return (await client.get(`/api/invitations/${token}`)).status;
}

describe("POST /api/projects/:projectId/invitations", () => {
  let harness: Harness;

  beforeAll(async () => {
    // The seat limit has its own tests (collaborator-limit.test.ts); these test the rest of the flow.
    harness = await createHarness({ PLAN_FREE_COLLABORATORS: "unlimited" });
  });

  afterAll(async () => {
    await harness.close();
  });

  const invite = (client: TestClient, cast: Cast, body: unknown) =>
    client.post(`/api/projects/${cast.projectId}/invitations`, body);

  it("lets the owner invite, normalizing and de-duplicating addresses, with a 14-day expiry", async () => {
    const cast = await seedCast(harness, "inviteOwner");
    const response = await invite(cast.owner, cast, {
      emails: ["  New.Person@Example.com ", "new.person@example.com", "other@example.com"],
      role: "editor",
    });
    const body = await cast.owner.json<CreateBody>(response);

    expect(response.status).toBe(200);
    expect(body.invited.map((item) => item.email)).toEqual([
      "new.person@example.com",
      "other@example.com",
    ]);
    expect(body.invited.every((item) => item.role === "editor")).toBe(true);
    expect(body.skipped).toEqual([]);

    const expiresIn = Date.parse(body.invited[0]?.expiresAt ?? "") - Date.now();
    expect(expiresIn).toBeGreaterThan(13 * DAY_MS);
    expect(expiresIn).toBeLessThanOrEqual(14 * DAY_MS);
  });

  it("reports existing members as already_member, including the caller's own address", async () => {
    const cast = await seedCast(harness, "inviteMembers");
    // Addresses come back lowercased, so the member checks compare in lowercase too.
    const response = await invite(cast.owner, cast, {
      emails: [
        "InviteMembersEditor@mantinebuilder.test",
        "invitemembersowner@mantinebuilder.test",
        "fresh@mantinebuilder.test",
      ],
      role: "viewer",
    });
    const body = await cast.owner.json<CreateBody>(response);

    expect(body.invited.map((item) => item.email)).toEqual(["fresh@mantinebuilder.test"]);
    expect(body.skipped).toEqual([
      { email: "invitememberseditor@mantinebuilder.test", reason: "already_member" },
      { email: "invitemembersowner@mantinebuilder.test", reason: "already_member" },
    ]);
  });

  it("emails the invite link, and the token in it opens the invitation", async () => {
    const cast = await seedCast(harness, "inviteLink");
    const before = await tokensSentTo(cast.owner, "linked@mantinebuilder.test");

    const body = await cast.owner.json<CreateBody>(
      await invite(cast.owner, cast, { emails: ["linked@mantinebuilder.test"], role: "viewer" }),
    );
    expect(body.invited).toHaveLength(1);

    const [sent] = await capturedEmails(cast.owner, "linked@mantinebuilder.test");
    expect(sent?.subject).toBe(
      "inviteLinkOwner invited you to inviteLink project on Mantine Builder",
    );
    expect(sent?.text).toContain("with the viewer role");

    const token = await newTokenSince(cast.owner, "linked@mantinebuilder.test", before);
    const preview = await cast.owner.json<PreviewBody>(
      await cast.owner.get(`/api/invitations/${token}`),
    );
    expect(preview).toEqual({
      status: "pending",
      projectName: "inviteLink project",
      inviter: { name: "inviteLinkOwner", avatarUrl: null },
      role: "viewer",
      email: "linked@mantinebuilder.test",
    });
  });

  it("refreshes an open invitation: same id, new link, and the old link stops working", async () => {
    const cast = await seedCast(harness, "inviteRefresh");
    const address = "refresh@mantinebuilder.test";

    const firstBefore = await tokensSentTo(cast.owner, address);
    const first = await cast.owner.json<CreateBody>(
      await invite(cast.owner, cast, { emails: [address], role: "viewer" }),
    );
    const oldToken = await newTokenSince(cast.owner, address, firstBefore);

    const secondBefore = await tokensSentTo(cast.owner, address);
    const second = await cast.owner.json<CreateBody>(
      await invite(cast.owner, cast, { emails: [address], role: "editor" }),
    );
    const newToken = await newTokenSince(cast.owner, address, secondBefore);

    expect(second.invited[0]?.id).toBe(first.invited[0]?.id);
    expect(second.invited[0]?.role).toBe("editor");
    expect(await previewStatus(cast.owner, oldToken)).toBe(404);
    expect(await previewStatus(cast.owner, newToken)).toBe(200);
  });

  it("lets editors invite viewers, and answers 403 'Editors can only invite viewers' for editors", async () => {
    const cast = await seedCast(harness, "inviteEditor");

    const viewer = await invite(cast.editor, cast, {
      emails: ["byeditor@mantinebuilder.test"],
      role: "viewer",
    });
    expect(viewer.status).toBe(200);
    expect((await cast.editor.json<CreateBody>(viewer)).invited).toHaveLength(1);

    const editor = await invite(cast.editor, cast, {
      emails: ["another@mantinebuilder.test"],
      role: "editor",
    });
    expect(editor.status).toBe(403);
    expect(await cast.editor.json(editor)).toEqual({
      error: true,
      message: "Editors can only invite viewers",
    });
  });

  it("skips open invitations an editor may not manage, and refreshes the ones it sent itself", async () => {
    const cast = await seedCast(harness, "inviteManage");
    const ownersInvite = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "ownersinvite@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    const editorsInvite = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "editorsinvite@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.editorId,
    });

    const body = await cast.editor.json<CreateBody>(
      await invite(cast.editor, cast, {
        emails: ["ownersinvite@mantinebuilder.test", "editorsinvite@mantinebuilder.test"],
        role: "viewer",
      }),
    );

    expect(body.skipped).toEqual([
      { email: "ownersinvite@mantinebuilder.test", reason: "already_invited" },
    ]);
    expect(body.invited.map((item) => item.id)).toEqual([editorsInvite.id]);
    expect(ownersInvite.id).not.toBe(editorsInvite.id);
  });

  it("refuses viewers, non-members and anonymous callers", async () => {
    const cast = await seedCast(harness, "inviteRefused");
    const payload = { emails: ["nope@mantinebuilder.test"], role: "viewer" };

    const viewer = await invite(cast.viewer, cast, payload);
    expect(viewer.status).toBe(403);
    expect(await cast.viewer.json(viewer)).toEqual({
      error: true,
      message: "Requires editor role",
    });

    const stranger = await invite(cast.stranger, cast, payload);
    expect(stranger.status).toBe(403);
    expect(await cast.stranger.json(stranger)).toEqual({
      error: true,
      message: "Not a member of this project",
    });

    const anon = new TestClient(harness);
    expect((await invite(anon, cast, payload)).status).toBe(401);
  });

  it("rejects owner or unknown roles, empty or oversized lists, and malformed addresses with 400", async () => {
    const cast = await seedCast(harness, "inviteInvalid");

    expect(
      (await invite(cast.owner, cast, { emails: ["a@mantinebuilder.test"], role: "owner" })).status,
    ).toBe(400);
    expect((await invite(cast.owner, cast, { emails: ["a@mantinebuilder.test"] })).status).toBe(
      400,
    );
    expect((await invite(cast.owner, cast, { emails: [], role: "viewer" })).status).toBe(400);
    expect(
      (await invite(cast.owner, cast, { emails: ["not-an-email"], role: "viewer" })).status,
    ).toBe(400);

    const tooMany = Array.from({ length: 21 }, (_, index) => `many${index}@mantinebuilder.test`);
    const oversized = await invite(cast.owner, cast, { emails: tooMany, role: "viewer" });
    expect(oversized.status).toBe(400);
    expect(await cast.owner.json(oversized)).toMatchObject({
      error: true,
      message: "Invalid request data",
    });

    const malformed = await cast.owner.send("POST", `/api/projects/${cast.projectId}/invitations`, {
      headers: { "content-type": "application/json" },
    });
    expect(malformed.status).toBe(400);
  });

  it("answers 429 once the sender's hourly email quota is spent, and sends nothing more", async () => {
    const cast = await seedCast(harness, "inviteQuota");
    await getDb(harness.env)
      .insert(rateLimitCounter)
      .values({
        key: inviteQuotaKey(cast.ownerId),
        count: 100_000,
        resetAt: new Date(Date.now() + 60 * 60 * 1000),
      });

    const response = await invite(cast.owner, cast, {
      emails: ["quota@mantinebuilder.test"],
      role: "viewer",
    });
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).not.toBeNull();
    expect(await cast.owner.json(response)).toMatchObject({ error: true });
    expect(await capturedEmails(cast.owner, "quota@mantinebuilder.test")).toEqual([]);
  });

  it("writes the email in the invitee's locale when they have an account, else in the inviter's", async () => {
    const cast = await seedCast(harness, "inviteLocale");
    const db = getDb(harness.env);
    await db.update(user).set({ locale: "es" }).where(eq(user.id, cast.ownerId));

    // No account for this address: the inviter's Spanish applies.
    await invite(cast.owner, cast, { emails: ["unknown@mantinebuilder.test"], role: "viewer" });
    const unknown = await capturedEmails(cast.owner, "unknown@mantinebuilder.test");
    expect(unknown[0]?.subject).toBe(
      "inviteLocaleOwner te invitó a inviteLocale project en Mantine Builder",
    );
    expect(unknown[0]?.text).toContain("Aceptá la invitación");

    // An English account gets English, even though the inviter writes Spanish.
    const friendId = await seedUser(harness, "inviteLocaleFriend");
    await db.update(user).set({ locale: "en" }).where(eq(user.id, friendId));
    await invite(cast.owner, cast, {
      emails: ["inviteLocaleFriend@mantinebuilder.test"],
      role: "viewer",
    });
    const friend = await capturedEmails(cast.owner, "invitelocalefriend@mantinebuilder.test");
    expect(friend[0]?.subject).toBe(
      "inviteLocaleOwner invited you to inviteLocale project on Mantine Builder",
    );
  });
});

describe("DELETE /api/projects/:projectId/invitations/:invitationId", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  const revoke = (client: TestClient, projectId: string, invitationId: string) =>
    client.delete(`/api/projects/${projectId}/invitations/${invitationId}`);

  it("lets the owner revoke any open invitation, which then reads as revoked", async () => {
    const cast = await seedCast(harness, "revokeOwner");
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "revoked-owner@mantinebuilder.test",
      role: "editor",
      invitedById: cast.editorId,
    });

    const response = await revoke(cast.owner, cast.projectId, invitation.id);
    expect(response.status).toBe(204);
    const preview = await cast.owner.json<PreviewBody>(
      await cast.owner.get(`/api/invitations/${invitation.token}`),
    );
    expect(preview.status).toBe("revoked");
  });

  it("lets editors revoke viewer invitations they sent, and refuses everything else they try", async () => {
    const cast = await seedCast(harness, "revokeEditor");
    const own = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "own-viewer@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.editorId,
    });
    const fromOwner = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "from-owner@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    const editorInvite = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "editor-invite@mantinebuilder.test",
      role: "editor",
      invitedById: cast.editorId,
    });

    expect((await revoke(cast.editor, cast.projectId, own.id)).status).toBe(204);

    const ownersInvite = await revoke(cast.editor, cast.projectId, fromOwner.id);
    expect(ownersInvite.status).toBe(403);
    expect(await cast.editor.json(ownersInvite)).toEqual({
      error: true,
      message: "Editors can only manage viewer invitations they sent",
    });

    expect((await revoke(cast.editor, cast.projectId, editorInvite.id)).status).toBe(403);
  });

  it("answers 403 to viewers, 403 to non-members and 401 to anonymous callers", async () => {
    const cast = await seedCast(harness, "revokeRefused");
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "refused@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    const viewer = await revoke(cast.viewer, cast.projectId, invitation.id);
    expect(viewer.status).toBe(403);
    expect(await cast.viewer.json(viewer)).toEqual({
      error: true,
      message: "Requires editor role",
    });

    expect((await revoke(cast.stranger, cast.projectId, invitation.id)).status).toBe(403);
    expect((await revoke(new TestClient(harness), cast.projectId, invitation.id)).status).toBe(401);
  });

  it("answers 404 for unknown, accepted, already revoked and other projects' invitations", async () => {
    const cast = await seedCast(harness, "revokeMissing");
    const other = await seedCast(harness, "revokeOther");
    const accepted = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "accepted-revoke@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      acceptedAt: new Date(),
    });
    const foreign = await seedInvitation(harness, {
      projectId: other.projectId,
      email: "foreign@mantinebuilder.test",
      role: "viewer",
      invitedById: other.ownerId,
    });
    const once = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "once@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    const unknown = await revoke(cast.owner, cast.projectId, "cnotaninvitationatall000");
    expect(unknown.status).toBe(404);
    expect(await cast.owner.json(unknown)).toEqual({
      error: true,
      message: "Invitation not found",
    });

    expect((await revoke(cast.owner, cast.projectId, accepted.id)).status).toBe(404);
    expect((await revoke(cast.owner, cast.projectId, foreign.id)).status).toBe(404);
    expect((await revoke(cast.owner, cast.projectId, once.id)).status).toBe(204);
    expect((await revoke(cast.owner, cast.projectId, once.id)).status).toBe(404);
  });
});

describe("POST /api/projects/:projectId/invitations/:invitationId/resend", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  const resend = (client: TestClient, projectId: string, invitationId: string) =>
    client.post(`/api/projects/${projectId}/invitations/${invitationId}/resend`);

  it("rotates the token, extends the expiry and emails the new link; the old link stops working", async () => {
    const cast = await seedCast(harness, "resendOwner");
    const address = "resend-owner@mantinebuilder.test";
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: address,
      role: "editor",
      invitedById: cast.ownerId,
      expiresAt: new Date(Date.now() + DAY_MS),
    });
    const before = await tokensSentTo(cast.owner, address);

    const response = await resend(cast.owner, cast.projectId, invitation.id);
    expect(response.status).toBe(200);
    const body = await cast.owner.json<{
      id: string;
      email: string;
      role: string;
      expiresAt: string;
    }>(response);
    expect(body).toEqual({
      id: invitation.id,
      email: address,
      role: "editor",
      expiresAt: expect.any(String),
    });
    expect(Date.parse(body.expiresAt) - Date.now()).toBeGreaterThan(13 * DAY_MS);

    const fresh = await newTokenSince(cast.owner, address, before);
    expect(await previewStatus(cast.owner, invitation.token)).toBe(404);
    expect(await previewStatus(cast.owner, fresh)).toBe(200);
  });

  it("lets editors resend their own viewer invitations and refuses other invitations", async () => {
    const cast = await seedCast(harness, "resendEditor");
    const own = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "resend-own@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.editorId,
    });
    const fromOwner = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "resend-owners@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });

    expect((await resend(cast.editor, cast.projectId, own.id)).status).toBe(200);

    const refused = await resend(cast.editor, cast.projectId, fromOwner.id);
    expect(refused.status).toBe(403);
    expect(await cast.editor.json(refused)).toEqual({
      error: true,
      message: "Editors can only manage viewer invitations they sent",
    });
  });

  it("answers 403 to viewers and non-members, 401 to anonymous, and 404 for missing or closed invitations", async () => {
    const cast = await seedCast(harness, "resendRefused");
    const open = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "resend-refused@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    const closed = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "resend-closed@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
      revokedAt: new Date(),
    });

    const viewer = await resend(cast.viewer, cast.projectId, open.id);
    expect(viewer.status).toBe(403);
    expect(await cast.viewer.json(viewer)).toEqual({
      error: true,
      message: "Requires editor role",
    });

    expect((await resend(cast.stranger, cast.projectId, open.id)).status).toBe(403);
    expect((await resend(new TestClient(harness), cast.projectId, open.id)).status).toBe(401);

    expect((await resend(cast.owner, cast.projectId, closed.id)).status).toBe(404);
    expect((await resend(cast.owner, cast.projectId, "cnotaninvitationatall000")).status).toBe(404);
  });

  it("answers 429 when the sender's quota is spent, and keeps the old link valid", async () => {
    const cast = await seedCast(harness, "resendQuota");
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "resend-quota@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    await getDb(harness.env)
      .insert(rateLimitCounter)
      .values({
        key: inviteQuotaKey(cast.ownerId),
        count: 100_000,
        resetAt: new Date(Date.now() + 60 * 60 * 1000),
      });

    expect((await resend(cast.owner, cast.projectId, invitation.id)).status).toBe(429);
    expect(await previewStatus(cast.owner, invitation.token)).toBe(200);
  });
});
