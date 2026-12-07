import { afterAll, beforeAll, afterEach, describe, expect, it, vi } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { seedCast, seedInvitation } from "./helpers";

/**
 * Production mode with a Mailgun key, so sends go through fetch. Mailgun is stubbed: every
 * message to `failing@...` gets a 500, every other message is accepted.
 */
function mailgunStub(failingTo: string[]) {
  return vi.fn(async (_url: string, init?: RequestInit) => {
    const body = init?.body;
    const to = body instanceof FormData ? body.get("to") : null;
    if (typeof to === "string" && failingTo.includes(to)) {
      return new Response("mailbox unavailable", { status: 500 });
    }
    return new Response(JSON.stringify({ id: "stub" }), { status: 200 });
  });
}

describe("invitation email delivery failures", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({
      ENVIRONMENT: "production",
      MAILGUN_API_KEY: "test-mailgun-key-not-a-secret",
      PLAN_FREE_COLLABORATORS: "unlimited",
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("reports a failed send as skipped with email_failed, and keeps the invitation so it can be resent", async () => {
    const cast = await seedCast(harness, "failSend");
    vi.stubGlobal("fetch", mailgunStub(["failing@mantinebuilder.test"]));

    const response = await cast.owner.post(`/api/projects/${cast.projectId}/invitations`, {
      emails: ["failing@mantinebuilder.test"],
      role: "viewer",
    });
    expect(response.status).toBe(200);
    expect(await cast.owner.json(response)).toMatchObject({
      invited: [],
      skipped: [{ email: "failing@mantinebuilder.test", reason: "email_failed" }],
    });

    const members = await cast.owner.json<{
      invitations: Array<{ email: string; status: string }>;
    }>(await cast.owner.get(`/api/projects/${cast.projectId}/members`));
    expect(members.invitations).toEqual([
      expect.objectContaining({ email: "failing@mantinebuilder.test", status: "pending" }),
    ]);
  });

  it("invites the addresses that send and skips the ones that do not, in one request", async () => {
    const cast = await seedCast(harness, "failMixed");
    vi.stubGlobal("fetch", mailgunStub(["failing2@mantinebuilder.test"]));

    const body = await cast.owner.json<{
      invited: Array<{ email: string }>;
      skipped: Array<{ email: string; reason: string }>;
    }>(
      await cast.owner.post(`/api/projects/${cast.projectId}/invitations`, {
        emails: ["ok@mantinebuilder.test", "failing2@mantinebuilder.test"],
        role: "editor",
      }),
    );

    expect(body.invited.map((item) => item.email)).toEqual(["ok@mantinebuilder.test"]);
    expect(body.skipped).toEqual([
      { email: "failing2@mantinebuilder.test", reason: "email_failed" },
    ]);
  });

  it("keeps the old resend link working when the resend email cannot be sent", async () => {
    const cast = await seedCast(harness, "failResend");
    const invitation = await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "failing3@mantinebuilder.test",
      role: "viewer",
      invitedById: cast.ownerId,
    });
    vi.stubGlobal("fetch", mailgunStub(["failing3@mantinebuilder.test"]));

    const response = await cast.owner.post(
      `/api/projects/${cast.projectId}/invitations/${invitation.id}/resend`,
    );
    expect(response.status).toBe(500);
    expect(await cast.owner.json(response)).toEqual({
      error: true,
      message: "Unable to send invitation email",
    });

    // The token was not rotated, so the link that was already sent still works.
    const preview = await new TestClient(harness).get(`/api/invitations/${invitation.token}`);
    expect(preview.status).toBe(200);
  });

  it("reports the failure of a send that rejects outright, the same way as a 500", async () => {
    const cast = await seedCast(harness, "failNetwork");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network down");
      }),
    );

    const body = await cast.owner.json<{ skipped: Array<{ reason: string }> }>(
      await cast.owner.post(`/api/projects/${cast.projectId}/invitations`, {
        emails: ["network@mantinebuilder.test"],
        role: "viewer",
      }),
    );
    expect(body.skipped).toEqual([
      { email: "network@mantinebuilder.test", reason: "email_failed" },
    ]);
  });
});
