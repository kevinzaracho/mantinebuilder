import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { getDb } from "../src/db/client";
import { page, pageHistory, theme } from "../src/db/schema";
import {
  type RealtimeServer,
  RoomSocket,
  eventually,
  roomUrl,
  seedPage,
  seedProject,
  seedTheme,
  seedUser,
  startRealtimeServer,
  wireSchemaViolations,
} from "./realtime-harness";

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

/** Node ids currently stored in D1 for a page. */
async function storedNodeIds(rt: RealtimeServer, pageId: string): Promise<string[]> {
  const row = await getDb(rt.env)
    .select({ nodesJson: page.nodesJson })
    .from(page)
    .where(eq(page.id, pageId))
    .get();
  return (row?.nodesJson ?? []).map((node) => node.id);
}

describe("room persistence, hibernation and reconnects", () => {
  let rt: RealtimeServer;

  beforeAll(async () => {
    rt = await startRealtimeServer();
  }, 120_000);

  afterAll(async () => {
    expect(wireSchemaViolations()).toEqual([]);
    await rt.close();
  });

  it("writes logged ops to D1 about two seconds after they were applied", async () => {
    const editor = await seedUser(rt, "flusha");
    const projectId = await seedProject(rt, [{ userId: editor.userId, role: "editor" }]);
    const { pageId, nodeId } = await seedPage(rt, projectId);
    const nodeNew = crypto.randomUUID();
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc: `page:${pageId}` });
    await socket.take("snapshot");

    socket.send({
      type: "ops",
      doc: `page:${pageId}`,
      ops: [insertOp(crypto.randomUUID(), nodeNew, "Later")],
    });
    await socket.take("ops");
    expect(await storedNodeIds(rt, pageId)).toEqual([nodeId]);

    const ids = await eventually(async () => {
      const current = await storedNodeIds(rt, pageId);
      return current.includes(nodeNew) ? current : null;
    }, 8_000);
    expect(ids).toEqual([nodeNew, nodeId]);
    socket.close();
  });

  it("writes the room's ops to D1 when its last socket closes", async () => {
    const editor = await seedUser(rt, "flushb");
    const projectId = await seedProject(rt, [{ userId: editor.userId, role: "editor" }]);
    const { pageId } = await seedPage(rt, projectId);
    const nodeNew = crypto.randomUUID();
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc: `page:${pageId}` });
    await socket.take("snapshot");
    socket.send({
      type: "ops",
      doc: `page:${pageId}`,
      ops: [insertOp(crypto.randomUUID(), nodeNew, "Bye")],
    });
    await socket.take("ops");

    socket.close();
    // Well before the two-second alarm, so only the close can have written it.
    const stored = await eventually(async () => {
      const current = await storedNodeIds(rt, pageId);
      return current.includes(nodeNew) ? current : null;
    }, 1_500);
    expect(stored).toContain(nodeNew);
  });

  it("keeps unflushed ops and the version when the room is evicted with its sockets open", async () => {
    const editor = await seedUser(rt, "hiberna");
    const projectId = await seedProject(rt, [{ userId: editor.userId, role: "editor" }]);
    const { pageId, nodeId } = await seedPage(rt, projectId);
    const doc = `page:${pageId}`;
    const nodeOne = crypto.randomUUID();
    const nodeTwo = crypto.randomUUID();

    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc });
    await socket.take("snapshot");
    socket.send({ type: "ops", doc, ops: [insertOp(crypto.randomUUID(), nodeOne, "One")] });
    expect((await socket.take("ops")).fromVersion).toBe(0);

    // Hibernation drops the object's memory. The socket stays connected.
    await rt.server.getWorker().evictDurableObject("ProjectRoom", {
      name: projectId,
      webSockets: "hibernate",
    });

    socket.send({ type: "ops", doc, ops: [insertOp(crypto.randomUUID(), nodeTwo, "Two")] });
    const afterWake = await socket.take("ops");
    expect(afterWake.fromVersion).toBe(1);

    socket.send({ type: "sync", doc });
    const snapshot = await socket.take("snapshot");
    expect(snapshot.version).toBe(2);
    const ids = (snapshot.state as { nodes: Array<{ id: string }> }).nodes.map((node) => node.id);
    expect(ids).toEqual([nodeTwo, nodeOne, nodeId]);
    socket.close();

    const stored = await eventually(async () => {
      const current = await storedNodeIds(rt, pageId);
      return current.length === 3 ? current : null;
    }, 3_000);
    expect(stored).toEqual([nodeTwo, nodeOne, nodeId]);
  });

  it("resumes a reconnecting client at the persisted version and answers its resends as duplicates", async () => {
    const editor = await seedUser(rt, "resume");
    const projectId = await seedProject(rt, [{ userId: editor.userId, role: "editor" }]);
    const { pageId, nodeId } = await seedPage(rt, projectId);
    const doc = `page:${pageId}`;
    const nodeNew = crypto.randomUUID();
    const opId = crypto.randomUUID();

    const first = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await first.take("welcome");
    first.send({ type: "subscribe", doc });
    await first.take("snapshot");
    first.send({ type: "ops", doc, ops: [insertOp(opId, nodeNew, "Resume")] });
    await first.take("ops");
    first.close();
    await eventually(
      async () => ((await storedNodeIds(rt, pageId)).includes(nodeNew) ? true : null),
      3_000,
    );

    // The client missed nothing, but it resends the op it never saw acknowledged.
    const second = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await second.take("welcome");
    second.send({ type: "subscribe", doc });
    const snapshot = await second.take("snapshot");
    expect(snapshot.version).toBe(1);
    expect(
      (snapshot.state as { nodes: Array<{ id: string }> }).nodes.map((node) => node.id),
    ).toEqual([nodeNew, nodeId]);

    await rt.server
      .getWorker()
      .evictDurableObject("ProjectRoom", { name: projectId, webSockets: "hibernate" });
    second.send({ type: "ops", doc, ops: [insertOp(opId, nodeNew, "Resume")] });
    const rejected = await second.take("reject");
    expect(rejected.reason).toBe("duplicate");
    expect(rejected.ids).toEqual([opId]);
    expect(await second.maybeTake("ops")).toBeNull();

    second.send({ type: "sync", doc });
    expect((await second.take("snapshot")).version).toBe(1);
    second.close();
  });

  it("records the state before a flush in history, at most once per five minutes", async () => {
    const editor = await seedUser(rt, "histed");
    const projectId = await seedProject(rt, [{ userId: editor.userId, role: "editor" }]);
    const { pageId, nodeId } = await seedPage(rt, projectId, "Original");
    const doc = `page:${pageId}`;
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), editor.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc });
    await socket.take("snapshot");

    const first = crypto.randomUUID();
    socket.send({ type: "ops", doc, ops: [insertOp(crypto.randomUUID(), first, "First")] });
    await socket.take("ops");
    await eventually(
      async () => ((await storedNodeIds(rt, pageId)).includes(first) ? true : null),
      8_000,
    );

    const historyRows = async () =>
      getDb(rt.env)
        .select({ userId: pageHistory.userId, nodesJson: pageHistory.nodesJson })
        .from(pageHistory)
        .where(eq(pageHistory.pageId, pageId));
    const afterFirst = await historyRows();
    expect(afterFirst).toHaveLength(1);
    // The entry keeps the state before the flush, and names the editor who made the change.
    expect(afterFirst[0]?.userId).toBe(editor.userId);
    expect(afterFirst[0]?.nodesJson.map((node) => node.id)).toEqual([nodeId]);

    const second = crypto.randomUUID();
    socket.send({ type: "ops", doc, ops: [insertOp(crypto.randomUUID(), second, "Second")] });
    await socket.take("ops");
    await eventually(
      async () => ((await storedNodeIds(rt, pageId)).includes(second) ? true : null),
      8_000,
    );
    expect(await historyRows()).toHaveLength(1);
    socket.close();
  });

  it("writes theme ops to D1 when the room closes", async () => {
    const owner = await seedUser(rt, "themeflush");
    const projectId = await seedProject(rt, [{ userId: owner.userId, role: "owner" }]);
    const themeId = await seedTheme(rt, projectId, { primaryColor: "teal" });
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), owner.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc: `theme:${themeId}` });
    await socket.take("snapshot");
    socket.send({
      type: "ops",
      doc: `theme:${themeId}`,
      ops: [
        { id: crypto.randomUUID(), op: { t: "theme.set", path: ["primaryColor"], value: "grape" } },
      ],
    });
    await socket.take("ops");
    socket.close();

    const json = await eventually(async () => {
      const row = await getDb(rt.env)
        .select({ json: theme.json })
        .from(theme)
        .where(eq(theme.id, themeId))
        .get();
      return row?.json.primaryColor === "grape" ? row.json : null;
    }, 1_500);
    expect(json).toEqual({ primaryColor: "grape" });
  });

  it("does not let a viewer's ops reach D1", async () => {
    const editor = await seedUser(rt, "dviewer");
    const viewer = await seedUser(rt, "dvwatch");
    const projectId = await seedProject(rt, [
      { userId: editor.userId, role: "editor" },
      { userId: viewer.userId, role: "viewer" },
    ]);
    const { pageId, nodeId } = await seedPage(rt, projectId);
    const doc = `page:${pageId}`;
    const socket = await RoomSocket.open(roomUrl(rt.base, projectId), viewer.cookie);
    await socket.take("welcome");
    socket.send({ type: "subscribe", doc });
    await socket.take("snapshot");
    socket.send({
      type: "ops",
      doc,
      ops: [insertOp(crypto.randomUUID(), crypto.randomUUID(), "no")],
    });
    await socket.take("reject");
    socket.close();

    await new Promise((done) => setTimeout(done, 2_500));
    expect(await storedNodeIds(rt, pageId)).toEqual([nodeId]);
  });
});
