import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { type Cast, seedCast, seedInvitation } from "./helpers";

/**
 * The permission matrix for every sharing endpoint. Each cell is one request from one kind of
 * caller against a fresh project, so cells never affect each other. The expected status follows
 * docs/v5/05-sharing.md: 401 for anonymous callers, 403 for non-members and for roles below the
 * minimum, and the success status for callers who may act.
 */

type Actor = "owner" | "editor" | "viewer" | "stranger" | "anonymous";
const ACTORS: Actor[] = ["owner", "editor", "viewer", "stranger", "anonymous"];

interface Ctx {
  harness: Harness;
  cast: Cast;
  label: string;
  /** The caller's own user id ("anonymous" uses the owner id as a placeholder, it gets 401). */
  self: string;
  /** The account a row is aimed at: someone other than the caller. */
  other: string;
  /** Set by `prepare` when the endpoint needs an existing row. */
  invitationId: string;
  token: string;
}

interface Endpoint {
  name: string;
  /** Seeds whatever the request refers to. Runs before every cell. */
  prepare?: (ctx: Ctx) => Promise<void>;
  /** Sends the request as `client`. */
  send: (ctx: Ctx, client: TestClient) => Promise<Response>;
  /** Expected status per caller. */
  expect: Record<Actor, number>;
}

/** Another member to aim at: the editor, except when the caller is the editor (then the viewer). */
function otherFor(actor: Actor, cast: Cast): string {
  return actor === "editor" ? cast.viewerId : cast.editorId;
}

const memberPath = (cast: Cast, userId: string) =>
  `/api/projects/${cast.projectId}/members/${userId}`;

const ENDPOINTS: Endpoint[] = [
  {
    name: "GET /api/projects/:id/members",
    send: ({ cast }, client) => client.get(`/api/projects/${cast.projectId}/members`),
    expect: { owner: 200, editor: 200, viewer: 200, stranger: 403, anonymous: 401 },
  },
  {
    name: "POST /api/projects/:id/invitations (viewer role)",
    send: ({ cast, label }, client) =>
      client.post(`/api/projects/${cast.projectId}/invitations`, {
        emails: [`${label.toLowerCase()}@mantinebuilder.test`],
        role: "viewer",
      }),
    expect: { owner: 200, editor: 200, viewer: 403, stranger: 403, anonymous: 401 },
  },
  {
    name: "POST /api/projects/:id/invitations (editor role)",
    send: ({ cast, label }, client) =>
      client.post(`/api/projects/${cast.projectId}/invitations`, {
        emails: [`${label.toLowerCase()}@mantinebuilder.test`],
        role: "editor",
      }),
    expect: { owner: 200, editor: 403, viewer: 403, stranger: 403, anonymous: 401 },
  },
  {
    name: "PATCH /api/projects/:id/members/:userId",
    send: ({ cast, other }, client) => client.patch(memberPath(cast, other), { role: "viewer" }),
    expect: { owner: 200, editor: 403, viewer: 403, stranger: 403, anonymous: 401 },
  },
  {
    name: "DELETE /api/projects/:id/members/:userId (someone else)",
    send: ({ cast, other }, client) => client.delete(memberPath(cast, other)),
    expect: { owner: 204, editor: 403, viewer: 403, stranger: 403, anonymous: 401 },
  },
  {
    name: "DELETE /api/projects/:id/members/:userId (leaving)",
    send: ({ cast, self }, client) => client.delete(memberPath(cast, self)),
    expect: { owner: 400, editor: 204, viewer: 204, stranger: 403, anonymous: 401 },
  },
  {
    name: "POST /api/projects/:id/transfer-ownership",
    send: ({ cast, other }, client) =>
      client.post(`/api/projects/${cast.projectId}/transfer-ownership`, { userId: other }),
    expect: { owner: 200, editor: 403, viewer: 403, stranger: 403, anonymous: 401 },
  },
  {
    name: "DELETE /api/projects/:id/invitations/:id (owner's viewer invitation)",
    prepare: async (ctx) => {
      const invitation = await seedInvitation(ctx.harness, {
        projectId: ctx.cast.projectId,
        email: `revoke-${ctx.label.toLowerCase()}@mantinebuilder.test`,
        role: "viewer",
        invitedById: ctx.cast.ownerId,
      });
      ctx.invitationId = invitation.id;
    },
    send: ({ cast, invitationId }, client) =>
      client.delete(`/api/projects/${cast.projectId}/invitations/${invitationId}`),
    expect: { owner: 204, editor: 403, viewer: 403, stranger: 403, anonymous: 401 },
  },
  {
    name: "DELETE /api/projects/:id/invitations/:id (editor's own viewer invitation)",
    prepare: async (ctx) => {
      const invitation = await seedInvitation(ctx.harness, {
        projectId: ctx.cast.projectId,
        email: `own-${ctx.label.toLowerCase()}@mantinebuilder.test`,
        role: "viewer",
        invitedById: ctx.cast.editorId,
      });
      ctx.invitationId = invitation.id;
    },
    send: ({ cast, invitationId }, client) =>
      client.delete(`/api/projects/${cast.projectId}/invitations/${invitationId}`),
    expect: { owner: 204, editor: 204, viewer: 403, stranger: 403, anonymous: 401 },
  },
  {
    name: "POST /api/projects/:id/invitations/:id/resend",
    prepare: async (ctx) => {
      const invitation = await seedInvitation(ctx.harness, {
        projectId: ctx.cast.projectId,
        email: `resend-${ctx.label.toLowerCase()}@mantinebuilder.test`,
        role: "viewer",
        invitedById: ctx.cast.ownerId,
      });
      ctx.invitationId = invitation.id;
    },
    send: ({ cast, invitationId }, client) =>
      client.post(`/api/projects/${cast.projectId}/invitations/${invitationId}/resend`),
    expect: { owner: 200, editor: 403, viewer: 403, stranger: 403, anonymous: 401 },
  },
  {
    name: "GET /api/invitations (the caller's pending list)",
    send: (_ctx, client) => client.get("/api/invitations"),
    expect: { owner: 200, editor: 200, viewer: 200, stranger: 200, anonymous: 401 },
  },
  {
    name: "GET /api/invitations/:token (public preview)",
    prepare: async (ctx) => {
      const invitation = await seedInvitation(ctx.harness, {
        projectId: ctx.cast.projectId,
        email: `preview-${ctx.label.toLowerCase()}@mantinebuilder.test`,
        role: "viewer",
        invitedById: ctx.cast.ownerId,
      });
      ctx.token = invitation.token;
    },
    send: ({ token }, client) => client.get(`/api/invitations/${token}`),
    expect: { owner: 200, editor: 200, viewer: 200, stranger: 200, anonymous: 200 },
  },
  {
    // Addressed to the viewer's account: only that account may accept.
    name: "POST /api/invitations/:token/accept",
    prepare: async (ctx) => {
      const invitation = await seedInvitation(ctx.harness, {
        projectId: ctx.cast.projectId,
        email: `${ctx.label}Viewer@mantinebuilder.test`,
        role: "viewer",
        invitedById: ctx.cast.ownerId,
      });
      ctx.token = invitation.token;
    },
    send: ({ token }, client) => client.post(`/api/invitations/${token}/accept`),
    expect: { owner: 403, editor: 403, viewer: 200, stranger: 403, anonymous: 401 },
  },
  {
    // Addressed to the stranger's account: only that account may decline.
    name: "POST /api/invitations/:token/decline",
    prepare: async (ctx) => {
      const invitation = await seedInvitation(ctx.harness, {
        projectId: ctx.cast.projectId,
        email: `${ctx.label}Stranger@mantinebuilder.test`,
        role: "viewer",
        invitedById: ctx.cast.ownerId,
      });
      ctx.token = invitation.token;
    },
    send: ({ token }, client) => client.post(`/api/invitations/${token}/decline`),
    expect: { owner: 403, editor: 403, viewer: 403, stranger: 200, anonymous: 401 },
  },
  {
    name: "POST /api/invitations/by-id/:id/accept",
    prepare: async (ctx) => {
      const invitation = await seedInvitation(ctx.harness, {
        projectId: ctx.cast.projectId,
        email: `${ctx.label}Stranger@mantinebuilder.test`,
        role: "editor",
        invitedById: ctx.cast.ownerId,
      });
      ctx.invitationId = invitation.id;
    },
    send: ({ invitationId }, client) =>
      client.post(`/api/invitations/by-id/${invitationId}/accept`),
    expect: { owner: 403, editor: 403, viewer: 403, stranger: 200, anonymous: 401 },
  },
];

describe("sharing permission matrix", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  ENDPOINTS.forEach((endpoint, endpointIndex) => {
    describe(endpoint.name, () => {
      ACTORS.forEach((actor, actorIndex) => {
        it(`${actor} gets ${endpoint.expect[actor]}`, async () => {
          const label = `Matrix${endpointIndex}x${actorIndex}`;
          const cast = await seedCast(harness, label);
          const self = actorId(actor, cast);
          const ctx: Ctx = {
            harness,
            cast,
            label,
            self,
            other: otherFor(actor, cast),
            invitationId: "",
            token: "",
          };
          await endpoint.prepare?.(ctx);

          const client = actor === "anonymous" ? new TestClient(harness) : clientOf(actor, cast);
          const response = await endpoint.send(ctx, client);

          expect(response.status).toBe(endpoint.expect[actor]);
        });
      });
    });
  });
});

function actorId(actor: Actor, cast: Cast): string {
  switch (actor) {
    case "owner":
      return cast.ownerId;
    case "editor":
      return cast.editorId;
    case "viewer":
      return cast.viewerId;
    case "stranger":
      return cast.strangerId;
    case "anonymous":
      return cast.ownerId;
  }
}

function clientOf(actor: Exclude<Actor, "anonymous">, cast: Cast): TestClient {
  return cast[actor];
}
