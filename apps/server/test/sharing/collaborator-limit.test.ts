import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { createHarness, type Harness } from "../helpers/harness";
import { clientFor, seedProject, seedUser } from "../projects/fixtures";
import { setPlan } from "../plans/helpers";
import { type Cast, capturedEmails, seedCast, seedInvitation } from "./helpers";
import type { TestClient } from "../helpers/client";

interface LimitBody {
  error: true;
  code: string;
  message: string;
  details: { plan: string; limit: number; used: number; adding: number };
}

interface InvitedBody {
  invited: Array<{ id: string; email: string }>;
  skipped: Array<{ email: string; reason: string }>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Sends a batch of invitations from `client` to the project of `cast`. */
function invite(client: TestClient, projectId: string, emails: string[], role = "viewer") {
  return client.post(`/api/projects/${projectId}/invitations`, { emails, role });
}

/** Whether an invitation email was sent to `address` (captured in the dev outbox). */
async function wasInvited(client: TestClient, address: string): Promise<boolean> {
  return (await capturedEmails(client, address)).length > 0;
}

describe("collaboratorsPerProject on invitations (free plan, limit 3)", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({ PLAN_FREE_COLLABORATORS: "3" });
  });

  afterAll(async () => {
    await harness.close();
  });

  // seedCast gives the project an owner, an editor and a viewer: two seats of three in use.

  it("fills the last seat, then refuses the next address with PLAN_LIMIT_COLLABORATORS", async () => {
    const cast: Cast = await seedCast(harness, "seatsLast");
    const last = await invite(cast.owner, cast.projectId, ["last@example.com"]);
    expect(last.status).toBe(200);

    const refused = await invite(cast.owner, cast.projectId, ["extra@example.com"]);
    expect(refused.status).toBe(403);
    const body = await cast.owner.json<LimitBody>(refused);
    expect(body).toEqual({
      error: true,
      code: "PLAN_LIMIT_COLLABORATORS",
      message: expect.stringContaining("3 collaborators per project"),
      details: { plan: "free", limit: 3, used: 3, adding: 1 },
    });
    // The refused request sent nothing.
    expect(await wasInvited(cast.owner, "extra@example.com")).toBe(false);
  });

  it("refuses a batch that does not fit as a whole, and writes none of it", async () => {
    const cast = await seedCast(harness, "seatsBatch");
    const refused = await invite(cast.owner, cast.projectId, [
      "one@example.com",
      "two@example.com",
    ]);

    expect(refused.status).toBe(403);
    expect((await cast.owner.json<LimitBody>(refused)).details).toMatchObject({
      used: 2,
      adding: 2,
      limit: 3,
    });
    expect(await wasInvited(cast.owner, "one@example.com")).toBe(false);
    expect(await wasInvited(cast.owner, "two@example.com")).toBe(false);
  });

  it("counts an editor's invitations against the owner's plan as well", async () => {
    const cast = await seedCast(harness, "seatsEditor");
    expect((await invite(cast.editor, cast.projectId, ["ed-one@example.com"])).status).toBe(200);

    const refused = await invite(cast.editor, cast.projectId, ["ed-two@example.com"]);
    expect(refused.status).toBe(403);
    expect((await cast.editor.json<LimitBody>(refused)).code).toBe("PLAN_LIMIT_COLLABORATORS");
  });

  it("does not need a seat for members or for addresses already invited", async () => {
    const cast = await seedCast(harness, "seatsNoNeed");
    expect((await invite(cast.owner, cast.projectId, ["pending@example.com"])).status).toBe(200);

    // At 3 of 3: the editor's address is a member, the pending one is already invited.
    const again = await invite(cast.owner, cast.projectId, [
      "seatsnoneededitor@mantinebuilder.test",
      "pending@example.com",
    ]);
    expect(again.status).toBe(200);
    const body = await cast.owner.json<InvitedBody>(again);
    expect(body.invited.map((item) => item.email)).toEqual(["pending@example.com"]);
    expect(body.skipped.map((item) => item.reason)).toEqual(["already_member"]);
  });

  it("frees a seat when an open invitation is revoked", async () => {
    const cast = await seedCast(harness, "seatsRevoke");
    const first = await invite(cast.owner, cast.projectId, ["revoke@example.com"]);
    const [invitedItem] = (await cast.owner.json<InvitedBody>(first)).invited;
    expect(invitedItem).toBeDefined();
    expect((await invite(cast.owner, cast.projectId, ["blocked@example.com"])).status).toBe(403);

    const revoked = await cast.owner.delete(
      `/api/projects/${cast.projectId}/invitations/${invitedItem?.id ?? ""}`,
    );
    expect(revoked.status).toBe(204);

    expect((await invite(cast.owner, cast.projectId, ["blocked@example.com"])).status).toBe(200);
  });

  it("does not count an invitation that has expired", async () => {
    const cast = await seedCast(harness, "seatsExpired");
    await seedInvitation(harness, {
      projectId: cast.projectId,
      email: "stale@example.com",
      role: "viewer",
      invitedById: cast.ownerId,
      expiresAt: new Date(Date.now() - DAY_MS),
    });

    // Two seats in use (the expired invitation is not one), so one more address fits.
    expect((await invite(cast.owner, cast.projectId, ["fresh@example.com"])).status).toBe(200);
  });
});

describe("collaboratorsPerProject follows the owner's plan", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({ PLAN_FREE_COLLABORATORS: "1", PLAN_PRO_COLLABORATORS: "4" });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("uses the pro limit for a pro owner, with the plan named in the refusal", async () => {
    const cast = await seedCast(harness, "seatsPro");
    await setPlan(harness, cast.ownerId, "pro");

    // Two seats in use of four: two more fit, the fifth does not.
    expect(
      (await invite(cast.owner, cast.projectId, ["p1@example.com", "p2@example.com"])).status,
    ).toBe(200);
    const refused = await invite(cast.owner, cast.projectId, ["p3@example.com"]);
    expect(refused.status).toBe(403);
    expect((await cast.owner.json<LimitBody>(refused)).details).toEqual({
      plan: "pro",
      limit: 4,
      used: 4,
      adding: 1,
    });
  });

  it("uses the free limit for a free owner, even when an editor sends the invitation", async () => {
    const cast = await seedCast(harness, "seatsFreeOwner");
    // Two members already exceed the free limit of one: nobody new can be added.
    const refused = await invite(cast.editor, cast.projectId, ["free@example.com"]);
    expect(refused.status).toBe(403);
    expect((await cast.editor.json<LimitBody>(refused)).details).toMatchObject({
      plan: "free",
      limit: 1,
    });
  });
});

describe("collaboratorsPerProject set to unlimited", () => {
  it("never refuses a pro owner", async () => {
    const harness = await createHarness({ PLAN_PRO_COLLABORATORS: "unlimited" });
    try {
      const ownerId = await seedUser(harness, "seatsUnlimitedOwner");
      await setPlan(harness, ownerId, "pro");
      const projectId = await seedProject(harness, "Unlimited", [
        { userId: ownerId, role: "owner" },
      ]);
      const owner = await clientFor(harness, ownerId);
      const emails = Array.from({ length: 8 }, (_, index) => `many${index}@example.com`);

      expect((await invite(owner, projectId, emails)).status).toBe(200);
    } finally {
      await harness.close();
    }
  });
});
