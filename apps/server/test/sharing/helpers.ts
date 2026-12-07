import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { projectInvitation } from "../../src/db/schema";
import { sha256Base64Url, randomToken } from "../../src/lib/crypto";
import { clientFor, seedProject, seedUser } from "../projects/fixtures";
import type { TestClient } from "../helpers/client";
import type { Harness } from "../helpers/harness";

/** A project with one member of each role, a non-member, and their signed-in clients. */
export interface Cast {
  projectId: string;
  ownerId: string;
  editorId: string;
  viewerId: string;
  strangerId: string;
  owner: TestClient;
  editor: TestClient;
  viewer: TestClient;
  stranger: TestClient;
}

/**
 * Creates a project with an owner, an editor and a viewer, plus a user outside it. Usernames
 * are prefixed with `label`, so each test gets its own accounts inside a shared harness.
 */
export async function seedCast(harness: Harness, label: string): Promise<Cast> {
  const ownerId = await seedUser(harness, `${label}Owner`);
  const editorId = await seedUser(harness, `${label}Editor`);
  const viewerId = await seedUser(harness, `${label}Viewer`);
  const strangerId = await seedUser(harness, `${label}Stranger`);
  const projectId = await seedProject(harness, `${label} project`, [
    { userId: ownerId, role: "owner" },
    { userId: editorId, role: "editor" },
    { userId: viewerId, role: "viewer" },
  ]);
  return {
    projectId,
    ownerId,
    editorId,
    viewerId,
    strangerId,
    owner: await clientFor(harness, ownerId),
    editor: await clientFor(harness, editorId),
    viewer: await clientFor(harness, viewerId),
    stranger: await clientFor(harness, strangerId),
  };
}

export interface SeededInvitation {
  id: string;
  /** Raw token, as the invite link carries it. */
  token: string;
}

export interface SeedInvitationInput {
  projectId: string;
  email: string;
  role: "editor" | "viewer";
  invitedById: string | null;
  /** Defaults to 14 days from now. */
  expiresAt?: Date;
  acceptedAt?: Date | null;
  revokedAt?: Date | null;
  createdAt?: Date;
}

/** Inserts an invitation row directly, with a known raw token. */
export async function seedInvitation(
  harness: Harness,
  input: SeedInvitationInput,
): Promise<SeededInvitation> {
  const token = randomToken(32);
  const id = createId();
  await getDb(harness.env)
    .insert(projectInvitation)
    .values({
      id,
      projectId: input.projectId,
      email: input.email.toLowerCase(),
      role: input.role,
      tokenHash: await sha256Base64Url(token),
      invitedById: input.invitedById,
      createdAt: input.createdAt ?? new Date(),
      expiresAt: input.expiresAt ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      acceptedAt: input.acceptedAt ?? null,
      revokedAt: input.revokedAt ?? null,
    });
  return { id, token };
}

interface CapturedEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Captured (not sent) emails for one recipient, newest first. */
export async function capturedEmails(client: TestClient, to: string): Promise<CapturedEmail[]> {
  const response = await client.get(`/api/dev/emails?to=${encodeURIComponent(to)}`);
  return client.json<CapturedEmail[]>(response);
}

/** Every invitation token captured in emails to `to`. Order is not relied on. */
export async function tokensSentTo(client: TestClient, to: string): Promise<string[]> {
  const tokens = new Set<string>();
  for (const message of await capturedEmails(client, to)) {
    for (const match of message.text.matchAll(/\/invite\/([A-Za-z0-9_-]+)/g)) {
      if (match[1]) {
        tokens.add(match[1]);
      }
    }
  }
  return [...tokens];
}

/** The token that appeared in emails to `to` since `before` was read. Throws when none did. */
export async function newTokenSince(
  client: TestClient,
  to: string,
  before: string[],
): Promise<string> {
  const fresh = (await tokensSentTo(client, to)).filter((token) => !before.includes(token));
  if (fresh.length !== 1 || fresh[0] === undefined) {
    throw new Error(`Expected exactly one new invitation link for ${to}, found ${fresh.length}`);
  }
  return fresh[0];
}
