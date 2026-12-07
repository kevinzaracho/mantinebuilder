import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { getDb } from "../src/db/client";
import { projectUserMember } from "../src/db/schema";
import { notifyRoom } from "../src/lib/room-notify";
import {
  type RealtimeServer,
  RoomSocket,
  roomUrl,
  seedPage,
  seedProject,
  seedTheme,
  seedUser,
  startRealtimeServer,
  wireSchemaViolations,
} from "./realtime-harness";

/** REST writes reach open rooms: the room reloads the doc and resyncs its subscribers. */
describe("REST writes reach the realtime room", () => {
  let rt: RealtimeServer;

  beforeAll(async () => {
    rt = await startRealtimeServer();
  }, 120_000);

  afterAll(async () => {
    expect(wireSchemaViolations()).toEqual([]);
    await rt.close();
  });

  it("sends a fresh snapshot to editors when a page is saved over REST", async () => {
    const editor = await seedUser(rt, "restpage");
    const projectId = await seedProject(rt, [{ userId: editor.userId, role: "editor" }]);
    const { pageId } = await seedPage(rt, projectId, "Before");
    const doc = `page:${pageId}`;
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc });
    expect((await socket.take("snapshot")).version).toBe(0);

    const restNode = crypto.randomUUID();
    const response = await rt.rest("PUT", "/api/pages/update", {
      cookie: editor.cookie,
      body: {
        pageId,
        nodesJson: [{ id: restNode, type: "Text", props: { children: "From REST" } }],
      },
    });
    expect(response.status).toBe(200);

    const snapshot = await socket.take("snapshot", (message) => message.version === 1);
    const nodes = (snapshot.state as { nodes: Array<{ id: string; props: { children: string } }> })
      .nodes;
    expect(nodes).toEqual([{ id: restNode, type: "Text", props: { children: "From REST" } }]);

    // Realtime ops continue from the version the REST write produced.
    const opNode = crypto.randomUUID();
    socket.send({
      type: "ops",
      doc,
      ops: [
        {
          id: crypto.randomUUID(),
          op: { t: "node.insert", parentId: null, index: 1, node: { id: opNode, type: "Text" } },
        },
      ],
    });
    expect((await socket.take("ops")).fromVersion).toBe(1);
    socket.close();
  });

  it("tells subscribers when their page is deleted over REST", async () => {
    const editor = await seedUser(rt, "restdel");
    const projectId = await seedProject(rt, [{ userId: editor.userId, role: "editor" }]);
    const { pageId } = await seedPage(rt, projectId);
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc: `page:${pageId}` });
    await socket.take("snapshot");

    const response = await rt.rest("DELETE", "/api/pages/delete", {
      cookie: editor.cookie,
      body: { pageId },
    });
    expect(response.status).toBe(200);

    const error = await socket.take("error");
    expect(error.code).toBe("DOC_DELETED");
    expect(error.message).toBe(`page:${pageId}`);
    socket.close();
  });

  it("sends a fresh theme snapshot when the theme is saved over REST", async () => {
    const owner = await seedUser(rt, "restthm");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const themeId = await seedTheme(rt, projectId, { primaryColor: "teal" });
    const doc = `theme:${themeId}`;
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc });
    await socket.take("snapshot");

    const response = await rt.rest("PUT", "/api/projects/themes/edit", {
      cookie: owner.cookie,
      body: { themeId, json: { primaryColor: "red" } },
    });
    expect(response.status).toBe(200);

    const snapshot = await socket.take("snapshot", (message) => message.version === 1);
    expect(snapshot.state).toEqual({ json: { primaryColor: "red" } });
    socket.close();
  });

  it("tells subscribers when their theme is deleted over REST", async () => {
    const owner = await seedUser(rt, "restthd");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const themeId = await seedTheme(rt, projectId);
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc: `theme:${themeId}` });
    await socket.take("snapshot");

    const response = await rt.rest("DELETE", "/api/projects/themes/edit", {
      cookie: owner.cookie,
      body: { themeId },
    });
    expect(response.status).toBe(204);

    const error = await socket.take("error");
    expect(error.code).toBe("DOC_DELETED");
    expect(error.message).toBe(`theme:${themeId}`);
    socket.close();
  });

  it("closes the socket of a member whose access was removed, with code 4003", async () => {
    const owner = await seedUser(rt, "kickown");
    const guest = await seedUser(rt, "kickgst");
    const projectId = await seedProject(rt, [
      { userId: owner.userId, role: "owner" },
      { userId: guest.userId, role: "editor" },
    ]);
    const guestSocket = await RoomSocket.open(roomUrl(rt.base, projectId), guest.cookie);
    const ownerSocket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await guestSocket.take("welcome");
    await ownerSocket.take("welcome");

    await getDb(rt.env)
      .delete(projectUserMember)
      .where(
        and(eq(projectUserMember.userId, guest.userId), eq(projectUserMember.projectId, projectId)),
      );
    await notifyRoom(rt.env, projectId, { kind: "members-changed" });

    const closed = await guestSocket.closed();
    expect(closed.code).toBe(4003);
    const left = await ownerSocket.take("peer.leave");
    expect(typeof left.clientId).toBe("string");
    ownerSocket.close();
  });

  it("closes every open socket of a project that the owner deletes over REST", async () => {
    const owner = await seedUser(rt, "delown");
    const editor = await seedUser(rt, "deledt");
    const projectId = await seedProject(rt, [
      { userId: owner.userId, role: "owner" },
      { userId: editor.userId, role: "editor" },
    ]);
    const editorSocket = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await editorSocket.take("welcome");

    const response = await rt.rest("DELETE", "/api/projects/delete", {
      cookie: owner.cookie,
      body: { projectId },
    });
    expect(response.status).toBe(204);

    const closed = await editorSocket.closed();
    expect(closed.code).toBe(4003);
  });

  it("applies a role change to the open socket, so a demoted editor's ops are refused", async () => {
    const owner = await seedUser(rt, "demoown");
    const editor = await seedUser(rt, "demoedt");
    const projectId = await seedProject(rt, [
      { userId: owner.userId, role: "owner" },
      { userId: editor.userId, role: "editor" },
    ]);
    const { pageId, nodeId } = await seedPage(rt, projectId);
    const doc = `page:${pageId}`;
    const editorSocket = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    const ownerSocket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await editorSocket.take("welcome");
    await ownerSocket.take("welcome");
    editorSocket.send({ type: "subscribe", doc });
    await editorSocket.take("snapshot");

    await getDb(rt.env)
      .update(projectUserMember)
      .set({ role: "viewer" })
      .where(
        and(
          eq(projectUserMember.userId, editor.userId),
          eq(projectUserMember.projectId, projectId),
        ),
      );
    await notifyRoom(rt.env, projectId, { kind: "members-changed" });

    const update = await ownerSocket.take("peer.join", (message) => {
      return (message.peer as { userId: string }).userId === editor.userId;
    });
    expect((update.peer as { role: string }).role).toBe("viewer");

    editorSocket.send({
      type: "ops",
      doc,
      ops: [{ id: crypto.randomUUID(), op: { t: "node.remove", nodeId } }],
    });
    expect((await editorSocket.take("reject")).reason).toBe("read-only");
    editorSocket.close();
    ownerSocket.close();
  });
});
