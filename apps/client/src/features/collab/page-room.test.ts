/**
 * The page editor store bridged to the room, with the real store. There is one store per
 * process, so the other editors in these tests are raw connections that send ops to the room.
 */

import { describe, it, expect, beforeEach } from "vite-plus/test";
import {
  applyPageOp,
  type DocKey,
  type PageDoc,
  type PageNode,
  type PageOp,
  type Peer,
} from "@mantinebuilder/collab";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { createPageAdapter } from "./page-room";
import { DocBinding } from "./doc-binding";
import { RoomSession } from "./room-session";
import { useCollabStore } from "./collab-store";
import { FakeRoom, type FakeConnection } from "./testing/fake-room";
import { pump, type PumpClient } from "./testing/pump";
import { testUuid } from "./testing/ids";

const KEY: DocKey = "page:p1";
const quiet = () => undefined;

function node(text: string): PageNode {
  return { id: testUuid(), type: "Text", props: { children: text } };
}

function freshRoom(): FakeRoom<PageDoc, PageOp> {
  return new FakeRoom<PageDoc, PageOp>({
    docKey: KEY,
    state: { nodes: [node("one")], settings: { canvas: { backgroundColor: "#ffffff" } } },
    apply: applyPageOp,
  });
}

interface Client {
  session: RoomSession;
  binding: DocBinding<PageDoc, PageOp>;
  holder: { conn: FakeConnection | null };
  pump: PumpClient;
  deleted: { count: number };
}

function createClient(): Client {
  const holder: { conn: FakeConnection | null } = { conn: null };
  const session = new RoomSession({
    setInterval: () => null,
    clearInterval: quiet,
    setTimeout: () => null,
    clearTimeout: quiet,
    log: quiet,
  });
  session.attach({
    send: (text) => {
      holder.conn?.toServer.push(text);
    },
  });
  const deleted = { count: 0 };
  const binding = new DocBinding<PageDoc, PageOp>({
    docKey: KEY,
    session,
    adapter: createPageAdapter({
      pageId: "p1",
      getName: () => "Home",
      canEdit: () => session.self?.role !== "viewer",
      onDeleted: () => {
        deleted.count += 1;
      },
    }),
  });
  return {
    session,
    binding,
    holder,
    deleted,
    pump: { session, current: () => holder.conn },
  };
}

function open(
  room: FakeRoom<PageDoc, PageOp>,
  client: Client,
  userId: string,
  role: Peer["role"],
): void {
  client.holder.conn = room.connect(`${userId}-${Math.random()}`, userId, role);
  client.session.handleOpen();
}

/** Another editor's connection: it sends ops straight to the room, like a remote browser would */
function rawEditor(room: FakeRoom<PageDoc, PageOp>, userId: string) {
  const conn = room.connect(`raw-${userId}`, userId, "editor");
  conn.toServer.push(JSON.stringify({ type: "subscribe", doc: KEY }));
  room.processNext(conn.id);
  return {
    send(ops: PageOp[]) {
      const envelopes = ops.map((op) => ({ id: `${userId}-${testUuid()}`, op }));
      conn.toServer.push(JSON.stringify({ type: "ops", doc: KEY, ops: envelopes }));
      room.processNext(conn.id);
    },
  };
}

const store = () => usePageEditorStore.getState();
const nodeIds = () => store().nodesJson.map((n) => n.id);

describe("page editor bridge (real store)", () => {
  beforeEach(() => {
    useCollabStore.getState().reset();
    store().clearCurrentPage();
    store().setSyncMode("room");
    usePageEditorStore.temporal.getState().clear();
    localStorage.clear();
  });

  it("shows the room's page once the first snapshot arrives, clean and without drafts", () => {
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    expect(store().roomLoaded).toBe(false);

    pump(room, [a.pump]);
    expect(store().roomLoaded).toBe(true);
    expect(store().currentPageId).toBe("p1");
    expect(store().currentPageName).toBe("Home");
    expect(nodeIds()).toEqual(room.room.state.nodes.map((n) => n.id));
    expect(store().canvasSettings.backgroundColor).toBe("#ffffff");
    expect(store().isDirty).toBe(false);
  });

  it("sends a local edit as ops, acknowledges them, and writes no draft", () => {
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    pump(room, [a.pump]);

    const added = node("two");
    store().addNode(null, added);
    expect(store().isDirty).toBe(false);
    expect(a.binding.pendingCount).toBe(1);

    pump(room, [a.pump]);
    expect(a.binding.pendingCount).toBe(0);
    expect(room.room.state.nodes.map((n) => n.id)).toContain(added.id);
    expect(nodeIds()).toEqual(room.room.state.nodes.map((n) => n.id));
    expect(localStorage.getItem("page-draft:p1")).toBeNull();
  });

  it("applies remote ops and keeps the selection while the selected node still exists", () => {
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    pump(room, [a.pump]);
    const first = nodeIds()[0] as string;
    store().selectNode(first);

    const remote = node("from beto");
    rawEditor(room, "beto").send([{ t: "node.insert", parentId: null, index: 0, node: remote }]);
    pump(room, [a.pump]);

    expect(nodeIds()).toEqual([remote.id, first]);
    expect(store().selectedNodeId).toBe(first);
    expect(store().isDirty).toBe(false);
  });

  it("drops the selection when a remote op removes the selected node", () => {
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    pump(room, [a.pump]);
    const first = nodeIds()[0] as string;
    store().selectNode(first);

    rawEditor(room, "beto").send([{ t: "node.remove", nodeId: first }]);
    pump(room, [a.pump]);
    expect(nodeIds()).toEqual([]);
    expect(store().selectedNodeId).toBeNull();
  });

  it("keeps a remote change when the local user undoes their own", async () => {
    // The undo history throttles recorded edits for 300 ms (module-wide). Let an earlier test's
    // throttle window end, so the first edit of this test is recorded at once.
    await new Promise((resolve) => setTimeout(resolve, 320));
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    pump(room, [a.pump]);

    const mine = node("mine");
    store().addNode(null, mine);
    pump(room, [a.pump]);

    const theirs = node("theirs");
    rawEditor(room, "beto").send([{ t: "node.insert", parentId: null, index: 0, node: theirs }]);
    pump(room, [a.pump]);
    expect(nodeIds()).toEqual([theirs.id, room.room.state.nodes[1]?.id, mine.id]);

    usePageEditorStore.temporal.getState().undo();
    // The undo removes only the local node; the remote one stays in the store and in the room
    expect(nodeIds()).toContain(theirs.id);
    expect(nodeIds()).not.toContain(mine.id);
    pump(room, [a.pump]);
    expect(room.room.state.nodes.map((n) => n.id)).toContain(theirs.id);
    expect(room.room.state.nodes.map((n) => n.id)).not.toContain(mine.id);
    expect(nodeIds()).toEqual(room.room.state.nodes.map((n) => n.id));
  });

  it("reverts a viewer's local change at once and sends nothing", () => {
    const room = freshRoom();
    const viewer = createClient();
    viewer.binding.attach();
    open(room, viewer, "vi", "viewer");
    pump(room, [viewer.pump]);
    const before = nodeIds();
    const version = room.room.version;

    store().addNode(null, node("not allowed"));
    expect(nodeIds()).toEqual(before);
    expect(viewer.binding.pendingCount).toBe(0);
    pump(room, [viewer.pump]);
    expect(room.room.version).toBe(version);
  });

  it("detaches when the room says the page was deleted", () => {
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    pump(room, [a.pump]);

    a.holder.conn?.toClient.push(
      JSON.stringify({ type: "error", code: "DOC_DELETED", message: KEY }),
    );
    pump(room, [a.pump]);
    expect(a.deleted.count).toBe(1);

    // After detaching, local edits are no longer sent
    store().addNode(null, node("late"));
    expect(a.binding.pendingCount).toBe(0);
  });
});
