import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import worker from "../src/index";
import { getDb } from "../src/db/client";
import { createId } from "../src/db/ids";
import {
  devEmail,
  easySignIn,
  errorLog,
  pagePreview,
  project,
  projectInvitation,
  recoveryCode,
  registeredCode,
  session,
  user,
} from "../src/db/schema";
import type { Env } from "../src/env";
import { runScheduledCleanup } from "../src/scheduled";
import { type Harness, createHarness } from "./helpers/harness";

const DAY = 24 * 60 * 60 * 1000;

describe("daily cleanup", () => {
  let harness: Harness;
  let db: ReturnType<typeof getDb>;
  let userId: string;

  beforeAll(async () => {
    harness = await createHarness();
    db = getDb(harness.env);
    userId = createId();
    await db.insert(user).values({
      id: userId,
      username: "cleanup_user",
      email: "cleanup@mantinebuilder.test",
      passwordHash: "x",
    });
  });

  afterAll(async () => {
    await harness.close();
  });

  it("removes expired rows and keeps the ones still in use", async () => {
    const now = Date.now();
    const past = new Date(now - DAY);
    const future = new Date(now + DAY);

    const expiredSession = createId();
    const liveSession = createId();
    await db.insert(session).values([
      { id: expiredSession, tokenHash: "hash-expired", userId, expiresAt: past },
      { id: liveSession, tokenHash: "hash-live", userId, expiresAt: future },
    ]);

    const expiredRecovery = createId();
    await db.insert(recoveryCode).values({
      id: expiredRecovery,
      email: "cleanup@mantinebuilder.test",
      code: "123456",
      expiresAt: past,
    });

    const expiredEasy = createId();
    await db.insert(easySignIn).values({
      id: expiredEasy,
      emails: ["cleanup@mantinebuilder.test"],
      token: "easy-expired",
      ua: "vitest",
      expiresAt: past,
    });

    const expiredPreview = createId();
    const livePreview = createId();
    await db.insert(pagePreview).values([
      { id: expiredPreview, nodesJson: [], pageName: "old", expiresAt: past },
      { id: livePreview, nodesJson: [], pageName: "new", expiresAt: future },
    ]);

    const oldDevEmail = createId();
    const recentDevEmail = createId();
    await db.insert(devEmail).values([
      {
        id: oldDevEmail,
        to: "old@mantinebuilder.test",
        subject: "old",
        text: "old",
        html: "old",
        createdAt: new Date(now - 8 * DAY),
      },
      {
        id: recentDevEmail,
        to: "new@mantinebuilder.test",
        subject: "new",
        text: "new",
        html: "new",
        createdAt: new Date(now - DAY),
      },
    ]);

    const oldError = createId();
    const recentError = createId();
    await db.insert(errorLog).values([
      { id: oldError, message: "old", source: "client", createdAt: new Date(now - 31 * DAY) },
      { id: recentError, message: "recent", source: "client", createdAt: new Date(now - DAY) },
    ]);

    // Pending registrations are kept: deleting them would silently verify the account.
    const pendingRegistration = createId();
    await db.insert(registeredCode).values({
      id: pendingRegistration,
      email: "pending@mantinebuilder.test",
      code: "654321",
      expiresAt: past,
    });

    await runScheduledCleanup(harness.env, now);

    const sessions = (await db.select({ id: session.id }).from(session)).map((row) => row.id);
    expect(sessions).not.toContain(expiredSession);
    expect(sessions).toContain(liveSession);

    expect(
      await db.select().from(recoveryCode).where(eq(recoveryCode.id, expiredRecovery)),
    ).toHaveLength(0);
    expect(await db.select().from(easySignIn).where(eq(easySignIn.id, expiredEasy))).toHaveLength(
      0,
    );

    const previews = (await db.select({ id: pagePreview.id }).from(pagePreview)).map(
      (row) => row.id,
    );
    expect(previews).not.toContain(expiredPreview);
    expect(previews).toContain(livePreview);

    const emails = (await db.select({ id: devEmail.id }).from(devEmail)).map((row) => row.id);
    expect(emails).not.toContain(oldDevEmail);
    expect(emails).toContain(recentDevEmail);

    const errors = (await db.select({ id: errorLog.id }).from(errorLog)).map((row) => row.id);
    expect(errors).not.toContain(oldError);
    expect(errors).toContain(recentError);

    expect(
      await db.select().from(registeredCode).where(eq(registeredCode.id, pendingRegistration)),
    ).toHaveLength(1);
  });

  it("purges project invitations that expired, were accepted or were revoked", async () => {
    const now = Date.now();
    const projectId = createId();
    await db.insert(project).values({ id: projectId, name: "Invites" });
    const invitation = (label: string, extra: Partial<typeof projectInvitation.$inferInsert>) => ({
      id: createId(),
      projectId,
      email: `${label}@mantinebuilder.test`,
      role: "editor",
      tokenHash: `invite-${label}-${createId()}`,
      expiresAt: new Date(now + DAY),
      ...extra,
    });
    const open = invitation("open", {});
    const expired = invitation("expired", { expiresAt: new Date(now - DAY) });
    const accepted = invitation("accepted", { acceptedAt: new Date(now - 1000) });
    const revoked = invitation("revoked", { revokedAt: new Date(now - 1000) });
    await db.insert(projectInvitation).values([open, expired, accepted, revoked]);

    await runScheduledCleanup(harness.env, now);

    const remaining = (await db.select({ id: projectInvitation.id }).from(projectInvitation))
      .map((row) => row.id)
      .filter((id) => [open, expired, accepted, revoked].some((item) => item.id === id));
    expect(remaining).toEqual([open.id]);
  });

  it("runs from the Worker scheduled handler", async () => {
    const expired = createId();
    await db.insert(session).values({
      id: expired,
      tokenHash: "hash-scheduled",
      userId,
      expiresAt: new Date(Date.now() - DAY),
    });

    const pending: Promise<unknown>[] = [];
    const ctx = {
      waitUntil: (promise: Promise<unknown>) => pending.push(promise),
      passThroughOnException: () => {},
    };
    worker.scheduled(
      {} as ScheduledController,
      harness.env as Env,
      ctx as unknown as ExecutionContext,
    );
    await Promise.all(pending);

    const remaining = await db
      .select({ id: session.id })
      .from(session)
      .where(eq(session.id, expired));
    expect(remaining).toHaveLength(0);
  });
});
