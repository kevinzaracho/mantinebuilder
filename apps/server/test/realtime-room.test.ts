import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import {
  type RealtimeServer,
  RoomSocket,
  roomUrl,
  seedPage,
  seedProject,
  seedTheme,
  seedUser,
  startRealtimeServer,
  upgradeStatus,
  wireSchemaViolations,
} from "./realtime-harness";

/** Ops in the wire format: a node insert under the root. */
function insertOp(id: string, nodeId: string, text: string) {
  return {
    id,
    op: {
      t: "node.insert",
      parentId: null,
      index: 0,
      node: { id: nodeId, type: "Text", props: { children: text } },
    },
  };
}

describe("project room over WebSocket", () => {
  let rt: RealtimeServer;

  beforeAll(async () => {
    rt = await startRealtimeServer();
  }, 120_000);

  afterAll(async () => {
    expect(wireSchemaViolations()).toEqual([]);
    await rt.close();
  });

  it("refuses anonymous upgrades with 401 and non-members with 403", async () => {
    const owner = await seedUser(rt, "owner");
    const stranger = await seedUser(rt, "stranger");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const path = `/api/projects/${projectId}/room`;

    expect(await upgradeStatus(rt.base, path)).toBe(401);
    expect(await upgradeStatus(rt.base, path, { cookie: stranger.cookie })).toBe(403);
  });

  it("answers a plain GET to the room with 426", async () => {
    const owner = await seedUser(rt, "plain");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const response = await rt.rest("GET", `/api/projects/${projectId}/room`, {
      cookie: owner.cookie,
    });
    expect(response.status).toBe(426);
  });

  it("welcomes a viewer with its own peer and the peers already present", async () => {
    const editor = await seedUser(rt, "welcomeed");
    const viewer = await seedUser(rt, "welcomevw");
    const projectId = await seedProject(rt, [
      { userId: editor.userId, role: "editor" },
      { userId: viewer.userId, role: "viewer" },
    ]);
    const first = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    const welcomeFirst = await first.take("welcome");
    expect((welcomeFirst.self as { role: string }).role).toBe("editor");

    const second = await RoomSocket.open(roomUrl(rt.base, projectId), viewer.cookie);
    const welcome = await second.take("welcome");
    const self = welcome.self as { role: string; userId: string; clientId: string; color: string };
    expect(self.role).toBe("viewer");
    expect(self.userId).toBe(viewer.userId);
    expect(self.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    const peers = welcome.peers as Array<{ clientId: string }>;
    expect(peers.map((peer) => peer.clientId)).toEqual([
      (welcomeFirst.self as { clientId: string }).clientId,
    ]);

    const joined = await first.take("peer.join");
    expect((joined.peer as { userId: string }).userId).toBe(viewer.userId);

    first.close();
    second.close();
  });

  it("answers the heartbeat ping with the pong without waking the room", async () => {
    const owner = await seedUser(rt, "pinger");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await socket.take("welcome");
    socket.send('{"type":"ping"}');
    const pong = await socket.take("pong");
    expect(pong.type).toBe("pong");
    socket.close();
  });

  it("broadcasts an editor's ops to every subscriber, including the sender as acknowledgement", async () => {
    const alice = await seedUser(rt, "alice");
    const bob = await seedUser(rt, "bobbob");
    const projectId = await seedProject(rt, [
      { userId: alice.userId, role: "editor" },
      { userId: bob.userId, role: "editor" },
    ]);
    const { pageId } = await seedPage(rt, projectId, "Hi");
    const doc = `page:${pageId}`;

    const a = await RoomSocket.open(roomUrl(rt.base, projectId), alice.cookie);
    const b = await RoomSocket.open(roomUrl(rt.base, projectId), bob.cookie);
    await a.take("welcome");
    await b.take("welcome");

    a.send({ type: "subscribe", doc });
    b.send({ type: "subscribe", doc });
    const snapshotA = await a.take("snapshot");
    const snapshotB = await b.take("snapshot");
    expect(snapshotA.version).toBe(0);
    expect(snapshotB.version).toBe(0);

    const nodeId = crypto.randomUUID();
    a.send({ type: "ops", doc, ops: [insertOp(crypto.randomUUID(), nodeId, "Added")] });

    const onA = await a.take("ops");
    const onB = await b.take("ops");
    expect(onA.fromVersion).toBe(0);
    expect(onB.fromVersion).toBe(0);
    expect(onA.clientId).toBe(onB.clientId);

    a.send({ type: "sync", doc });
    const resynced = await a.take("snapshot");
    expect(resynced.version).toBe(1);
    const nodes = (resynced.state as { nodes: Array<{ id: string }> }).nodes;
    expect(nodes.map((node) => node.id)).toContain(nodeId);

    a.close();
    b.close();
  });

  it("applies theme ops to a subscribed theme", async () => {
    const owner = await seedUser(rt, "themeown");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const themeId = await seedTheme(rt, projectId, { primaryColor: "teal" });
    const doc = `theme:${themeId}`;

    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc });
    expect((await socket.take("snapshot")).version).toBe(0);

    socket.send({
      type: "ops",
      doc,
      ops: [
        { id: crypto.randomUUID(), op: { t: "theme.set", path: ["primaryColor"], value: "grape" } },
      ],
    });
    const echoed = await socket.take("ops");
    expect(echoed.fromVersion).toBe(0);

    socket.send({ type: "sync", doc });
    const state = await socket.take("snapshot");
    expect(state.state).toEqual({ json: { primaryColor: "grape" } });
    socket.close();
  });

  it("refuses to subscribe to a page of another project", async () => {
    const owner = await seedUser(rt, "isolate");
    const projectA = await seedProject(rt, [{ userId: owner.userId, role: "owner" }], "A");
    const projectB = await seedProject(rt, [{ userId: owner.userId, role: "owner" }], "B");
    const { pageId } = await seedPage(rt, projectB);

    const socket = await RoomSocket.open(roomUrl(rt.base, projectA), owner.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc: `page:${pageId}` });
    const error = await socket.take("error");
    expect(error.code).toBe("NOT_FOUND");
    socket.close();
  });

  it("refuses ops on a doc the socket did not subscribe to", async () => {
    const owner = await seedUser(rt, "unsub");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const { pageId, nodeId } = await seedPage(rt, projectId);
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await socket.take("welcome");
    socket.send({
      type: "ops",
      doc: `page:${pageId}`,
      ops: [insertOp(crypto.randomUUID(), nodeId, "x")],
    });
    expect((await socket.take("error")).code).toBe("NOT_SUBSCRIBED");
    socket.close();
  });

  it("rejects ops from a viewer with a reject message and never broadcasts them", async () => {
    const editor = await seedUser(rt, "vedit");
    const viewer = await seedUser(rt, "vview");
    const projectId = await seedProject(rt, [
      { userId: editor.userId, role: "editor" },
      { userId: viewer.userId, role: "viewer" },
    ]);
    const { pageId, nodeId } = await seedPage(rt, projectId);
    const doc = `page:${pageId}`;
    const watcher = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    const reader = await RoomSocket.open(roomUrl(rt.base, projectId), viewer.cookie);
    await watcher.take("welcome");
    await reader.take("welcome");
    watcher.send({ type: "subscribe", doc });
    reader.send({ type: "subscribe", doc });
    await watcher.take("snapshot");
    await reader.take("snapshot");

    const opId = crypto.randomUUID();
    reader.send({ type: "ops", doc, ops: [insertOp(opId, nodeId, "nope")] });
    const rejected = await reader.take("reject");
    expect(rejected.reason).toBe("read-only");
    expect(rejected.ids).toEqual([opId]);
    expect(await watcher.maybeTake("ops")).toBeNull();
    reader.close();
    watcher.close();
  });

  it("relays presence to the others and does not echo it to the sender", async () => {
    const alice = await seedUser(rt, "presa");
    const bob = await seedUser(rt, "presb");
    const projectId = await seedProject(rt, [
      { userId: alice.userId, role: "editor" },
      { userId: bob.userId, role: "editor" },
    ]);
    const a = await RoomSocket.open(roomUrl(rt.base, projectId), alice.cookie);
    const b = await RoomSocket.open(roomUrl(rt.base, projectId), bob.cookie);
    const welcomeA = await a.take("welcome");
    await b.take("welcome");
    const aClientId = (welcomeA.self as { clientId: string }).clientId;

    const state = {
      location: { kind: "project" },
      cursor: { x: 0.25, y: 120 },
      selection: [],
      activity: "idle",
    };
    a.send({ type: "presence", state });
    const relayed = await b.take("presence");
    expect(relayed.clientId).toBe(aClientId);
    expect((relayed.state as { cursor: unknown }).cursor).toEqual({ x: 0.25, y: 120 });
    expect(await a.maybeTake("presence")).toBeNull();
    a.close();
    b.close();
  });

  it("announces a departing peer to the rest of the room", async () => {
    const alice = await seedUser(rt, "leavea");
    const bob = await seedUser(rt, "leaveb");
    const projectId = await seedProject(rt, [
      { userId: alice.userId, role: "editor" },
      { userId: bob.userId, role: "editor" },
    ]);
    const a = await RoomSocket.open(roomUrl(rt.base, projectId), alice.cookie);
    const b = await RoomSocket.open(roomUrl(rt.base, projectId), bob.cookie);
    const clientId = ((await a.take("welcome")).self as { clientId: string }).clientId;
    await b.take("welcome");

    a.close();
    const left = await b.take("peer.leave");
    expect(left.clientId).toBe(clientId);
    b.close();
  });

  it("answers oversized frames, bad JSON and oversized batches with error codes", async () => {
    const owner = await seedUser(rt, "limits");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const { pageId, nodeId } = await seedPage(rt, projectId);
    const doc = `page:${pageId}`;
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await socket.take("welcome");

    socket.send("x".repeat(600 * 1024));
    expect((await socket.take("error")).code).toBe("FRAME_TOO_LARGE");

    socket.send("{not json");
    expect((await socket.take("error")).code).toBe("BAD_JSON");

    socket.send({ type: "subscribe", doc });
    await socket.take("snapshot");
    const batch = Array.from({ length: 201 }, () => insertOp(crypto.randomUUID(), nodeId, "y"));
    socket.send({ type: "ops", doc, ops: batch });
    expect((await socket.take("error")).code).toBe("BATCH_TOO_LARGE");
    socket.close();
  });

  it("refuses upgrades from an origin outside the allowlist with 403", async () => {
    const owner = await seedUser(rt, "origin");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const path = `/api/projects/${projectId}/room`;
    expect(
      await upgradeStatus(rt.base, path, { cookie: owner.cookie, origin: "https://evil.example" }),
    ).toBe(403);
    // An allowlisted origin passes the origin check, and the upgrade succeeds with a session.
    expect(
      await upgradeStatus(rt.base, path, {
        cookie: owner.cookie,
        origin: "https://app.mantinebuilder.test:5200",
      }),
    ).toBe(101);
  });
});
