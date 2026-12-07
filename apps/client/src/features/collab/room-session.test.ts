import { describe, it, expect, beforeEach } from "vite-plus/test";
import type { DocKey, OpEnvelope, Peer, PresenceState } from "@mantinebuilder/collab";
import { useCollabStore } from "./collab-store";
import { HEARTBEAT_FRAME, RoomSession, type RoomDocBinding, type RoomNotice } from "./room-session";
import { OFFLINE_FALLBACK_MS, ROOM_HEARTBEAT_MS } from "./room-config";

const PAGE: DocKey = "page:p1";

const self: Peer = {
  clientId: "me",
  userId: "u-me",
  name: "Kevin",
  avatarUrl: null,
  color: "#1C7ED6",
  role: "editor",
};

const ana: Peer = {
  clientId: "ana",
  userId: "u-ana",
  name: "Ana",
  avatarUrl: null,
  color: "#E03131",
  role: "editor",
};

const presence: PresenceState = {
  location: { kind: "page", id: "p1" },
  cursor: null,
  selection: [],
};

interface FakeBinding extends RoomDocBinding {
  snapshots: { state: unknown; version: number }[];
  opsSeen: { fromVersion: number; ops: OpEnvelope[]; clientId: string }[];
  rejects: { ids: string[]; reason: string }[];
  deletedCount: number;
  restSaved: number;
}

/** A binding that records what the session routes to it. */
function fakeBinding(docKey: DocKey = PAGE, pending = 0): FakeBinding {
  const binding: FakeBinding = {
    docKey,
    pendingCount: pending,
    snapshots: [],
    opsSeen: [],
    rejects: [],
    deletedCount: 0,
    restSaved: 0,
    snapshot: (state, version) => {
      binding.snapshots.push({ state, version });
    },
    ops: (message) => {
      binding.opsSeen.push(message);
    },
    rejected: (ids, reason) => {
      binding.rejects.push({ ids, reason });
    },
    markRestSaved: () => {
      binding.restSaved += 1;
    },
    deleted: () => {
      binding.deletedCount += 1;
    },
  };
  return binding;
}

/** Fake timers and a socket that records every outgoing frame. */
function harness() {
  let now = 1_000;
  const intervals = new Map<number, { callback: () => void; ms: number }>();
  const timeouts = new Map<number, { callback: () => void; at: number }>();
  let nextHandle = 1;
  const frames: string[] = [];
  const notices: RoomNotice[] = [];
  const joins: Peer[] = [];
  const leaves: Peer[] = [];

  const session = new RoomSession({
    now: () => now,
    setInterval: (callback, ms) => {
      const handle = nextHandle++;
      intervals.set(handle, { callback, ms });
      return handle;
    },
    clearInterval: (handle) => {
      intervals.delete(handle as number);
    },
    setTimeout: (callback, ms) => {
      const handle = nextHandle++;
      timeouts.set(handle, { callback, at: now + ms });
      return handle;
    },
    clearTimeout: (handle) => {
      timeouts.delete(handle as number);
    },
    onNotice: (notice) => notices.push(notice),
    onPeerJoin: (peer) => joins.push(peer),
    onPeerLeave: (peer) => leaves.push(peer),
    log: () => undefined,
  });
  session.attach({
    send: (text) => {
      frames.push(text);
    },
  });

  return {
    session,
    frames,
    notices,
    joins,
    leaves,
    intervals,
    advance(ms: number) {
      now += ms;
      for (const [handle, timer] of timeouts) {
        if (timer.at <= now) {
          timeouts.delete(handle);
          timer.callback();
        }
      }
    },
    tick(ms: number) {
      for (const interval of intervals.values()) {
        if (ms % interval.ms === 0) interval.callback();
      }
    },
  };
}

function welcome(peers: Peer[] = []) {
  return JSON.stringify({
    type: "welcome",
    self,
    peers: peers.map((peer) => ({ ...peer, state: null })),
  });
}

describe("RoomSession", () => {
  beforeEach(() => {
    useCollabStore.getState().reset();
  });

  it("is connecting until the room welcomes the socket", () => {
    const h = harness();
    h.session.handleOpen();
    expect(useCollabStore.getState().status).toBe("connecting");
    expect(h.session.connected).toBe(false);

    h.session.handleMessage(welcome());
    expect(useCollabStore.getState().status).toBe("online");
    expect(h.session.connected).toBe(true);
    expect(h.session.selfClientId).toBe("me");
  });

  it("sends the heartbeat frame on the heartbeat interval while the socket is open", () => {
    const h = harness();
    h.session.handleOpen();
    const [interval] = [...h.intervals.values()];
    expect(interval?.ms).toBe(ROOM_HEARTBEAT_MS);
    interval?.callback();
    expect(h.frames).toEqual([HEARTBEAT_FRAME]);
    expect(HEARTBEAT_FRAME).toBe('{"type":"ping"}');

    h.session.handleClose();
    expect(h.intervals.size).toBe(0);
  });

  it("subscribes every binding after each welcome, because a new socket has no subscriptions", () => {
    const h = harness();
    const binding = fakeBinding();
    h.session.subscribe(binding);
    expect(h.frames).toEqual([]);

    h.session.handleOpen();
    h.session.handleMessage(welcome());
    expect(h.frames).toEqual([JSON.stringify({ type: "subscribe", doc: PAGE })]);

    h.session.handleClose();
    h.session.handleOpen();
    h.session.handleMessage(welcome());
    expect(h.frames.at(-1)).toBe(JSON.stringify({ type: "subscribe", doc: PAGE }));
    expect(h.frames).toHaveLength(2);
  });

  it("refuses to send while offline, and reports the pending count", () => {
    const h = harness();
    expect(h.session.send({ type: "sync", doc: PAGE })).toBe(false);
    h.session.subscribe(fakeBinding(PAGE, 3));
    h.session.notifyPending();
    expect(useCollabStore.getState().pendingOps).toBe(3);
    expect(h.frames).toEqual([]);
  });

  it("routes snapshots, ops and rejects to the binding of the document", () => {
    const h = harness();
    const binding = fakeBinding();
    h.session.subscribe(binding);
    h.session.handleOpen();
    h.session.handleMessage(welcome());

    h.session.handleMessage(
      JSON.stringify({ type: "snapshot", doc: PAGE, version: 4, state: { nodes: [] } }),
    );
    expect(binding.snapshots).toEqual([{ state: { nodes: [] }, version: 4 }]);

    const op = { id: "op-1", op: { t: "node.remove", nodeId: "n1" } };
    h.session.handleMessage(
      JSON.stringify({ type: "ops", doc: PAGE, fromVersion: 4, ops: [op], clientId: "ana" }),
    );
    expect(binding.opsSeen).toEqual([
      expect.objectContaining({ fromVersion: 4, ops: [op], clientId: "ana" }),
    ]);

    h.session.handleMessage(
      JSON.stringify({ type: "reject", doc: PAGE, ids: ["op-9"], reason: "duplicate" }),
    );
    expect(binding.rejects).toEqual([{ ids: ["op-9"], reason: "duplicate" }]);
    // Duplicates are expected after a reconnect, so they are not announced
    expect(h.notices).toEqual([]);

    h.session.handleMessage(
      JSON.stringify({ type: "reject", doc: PAGE, ids: ["op-2"], reason: "read-only" }),
    );
    expect(h.notices).toEqual([{ kind: "rejected", docKey: PAGE, reason: "read-only" }]);
  });

  it("ignores frames for documents without a binding", () => {
    const h = harness();
    h.session.handleOpen();
    h.session.handleMessage(welcome());
    expect(() =>
      h.session.handleMessage(
        JSON.stringify({ type: "snapshot", doc: "theme:t1", version: 0, state: { json: {} } }),
      ),
    ).not.toThrow();
  });

  it("drops invalid, non-JSON and binary frames without throwing, and ignores pong", () => {
    const h = harness();
    h.session.handleOpen();
    h.session.handleMessage(welcome());
    expect(() => h.session.handleMessage("not json")).not.toThrow();
    expect(() => h.session.handleMessage(JSON.stringify({ type: "nope" }))).not.toThrow();
    expect(() => h.session.handleMessage(new ArrayBuffer(8))).not.toThrow();
    expect(() => h.session.handleMessage('{"type":"pong"}')).not.toThrow();
    expect(h.notices).toEqual([]);
    expect(useCollabStore.getState().status).toBe("online");
  });

  it("tells the binding that its document was deleted, and reports other server errors", () => {
    const h = harness();
    const binding = fakeBinding();
    h.session.subscribe(binding);
    h.session.handleOpen();
    h.session.handleMessage(welcome());

    h.session.handleMessage(JSON.stringify({ type: "error", code: "DOC_DELETED", message: PAGE }));
    expect(binding.deletedCount).toBe(1);

    h.session.handleMessage(
      JSON.stringify({ type: "error", code: "BATCH_TOO_LARGE", message: "too many ops" }),
    );
    expect(h.notices).toEqual([
      { kind: "server-error", code: "BATCH_TOO_LARGE", message: "too many ops" },
    ]);
  });

  it("keeps the roster: joins notify once, presence updates, leaves report the last name", () => {
    const h = harness();
    h.session.handleOpen();
    h.session.handleMessage(welcome());

    h.session.handleMessage(JSON.stringify({ type: "peer.join", peer: ana }));
    expect(h.joins).toEqual([ana]);
    expect(useCollabStore.getState().peers.ana?.peer.name).toBe("Ana");

    // A role change for a known peer is an update, not a new join
    h.session.handleMessage(
      JSON.stringify({ type: "peer.join", peer: { ...ana, role: "viewer" } }),
    );
    expect(h.joins).toEqual([ana]);
    expect(useCollabStore.getState().peers.ana?.peer.role).toBe("viewer");

    h.session.handleMessage(JSON.stringify({ type: "presence", clientId: "ana", state: presence }));
    expect(useCollabStore.getState().peers.ana?.state).toEqual(presence);

    h.session.handleMessage(JSON.stringify({ type: "peer.leave", clientId: "ana" }));
    expect(h.leaves.map((peer) => peer.name)).toEqual(["Ana"]);
    expect(useCollabStore.getState().peers.ana).toBeUndefined();
  });

  it("does not announce its own join, and takes a new role for itself", () => {
    const h = harness();
    h.session.handleOpen();
    h.session.handleMessage(welcome());
    h.session.handleMessage(
      JSON.stringify({ type: "peer.join", peer: { ...self, role: "viewer" } }),
    );
    expect(h.joins).toEqual([]);
    expect(h.session.self?.role).toBe("viewer");
  });

  it("reports offline after a close, and long offline only after the fallback delay", () => {
    const h = harness();
    h.session.handleOpen();
    h.session.handleMessage(welcome());
    h.session.handleClose();
    expect(useCollabStore.getState().status).toBe("offline");
    expect(h.session.connected).toBe(false);

    h.advance(OFFLINE_FALLBACK_MS - 1);
    expect(useCollabStore.getState().offlineLong).toBe(false);
    h.advance(1);
    expect(useCollabStore.getState().offlineLong).toBe(true);
  });

  it("clears the long-offline flag when the room is back", () => {
    const h = harness();
    h.session.handleOpen();
    h.session.handleClose();
    h.advance(OFFLINE_FALLBACK_MS);
    expect(useCollabStore.getState().offlineLong).toBe(true);

    h.session.handleOpen();
    h.session.handleMessage(welcome());
    expect(useCollabStore.getState().offlineLong).toBe(false);
    expect(useCollabStore.getState().status).toBe("online");
  });

  it("unsubscribes once and forgets the binding", () => {
    const h = harness();
    const binding = fakeBinding();
    h.session.handleOpen();
    h.session.handleMessage(welcome());
    const unsubscribe = h.session.subscribe(binding);
    unsubscribe();
    unsubscribe();
    expect(h.frames.at(-1)).toBe(JSON.stringify({ type: "unsubscribe", doc: PAGE }));
    expect(h.session.binding(PAGE)).toBeUndefined();
    expect(h.frames.filter((frame) => frame.includes("unsubscribe"))).toHaveLength(1);
  });

  it("stops everything after close, so a late frame does not reach a closed session", () => {
    const h = harness();
    const binding = fakeBinding();
    h.session.subscribe(binding);
    h.session.handleOpen();
    h.session.handleMessage(welcome());
    h.session.close();
    h.session.handleMessage(
      JSON.stringify({ type: "snapshot", doc: PAGE, version: 0, state: { nodes: [] } }),
    );
    expect(binding.snapshots).toEqual([]);
    expect(h.intervals.size).toBe(0);
  });
});
