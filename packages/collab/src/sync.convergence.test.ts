import { describe, expect, it } from "vite-plus/test";
import { jsonEqual } from "./canonical";
import { DocSync } from "./sync";
import { RoomDocState } from "./room";
import { rebaseSnapshots } from "./undo";
import { applyPageOp } from "./page-ops";
import { diffPageDoc } from "./page-diff";
import { applyThemeOp, diffThemeDoc } from "./theme-ops";
import { mutatePageDoc, mutateThemeDoc, randomPageDoc, randomThemeDoc } from "./testing/gen";
import { createRng, type Rng } from "./testing/rng";
import type { AnyOp, OpEnvelope, PageDoc, PageOp, ThemeDoc, ThemeOp } from "./types";

/*
 * Convergence simulation. One room (RoomDocState) and three DocSync clients exchange messages
 * over simulated WebSocket links:
 *  - each link is FIFO, with random delays;
 *  - a disconnect drops everything in flight in both directions (epoch check);
 *  - a reconnect syncs and then resends every pending op;
 *  - the client also issues forced resyncs at random;
 *  - the room answers resends of applied ops with reject { reason: "duplicate" }.
 * After the random phase, all clients reconnect and resend until nothing is pending. Then every
 * client's confirmed and displayed state must equal the room state, and the versions must match.
 */

const CLIENTS = ["c0", "c1", "c2"];
const STEPS = 160;
const PAGE_SCENARIOS = 250;
const THEME_SCENARIOS = 120;
const MAX_ROUNDS = 80;

interface Spec<D, O extends AnyOp> {
  initial: (rng: Rng) => D;
  apply: (doc: D, op: O) => D;
  /** Ops that turn `doc` into a random edited version of it. */
  edit: (rng: Rng, doc: D) => O[];
  same: (a: D, b: D) => boolean;
}

const pageSpec: Spec<PageDoc, PageOp> = {
  initial: (rng) => randomPageDoc(rng, 8),
  apply: applyPageOp,
  edit: (rng, doc) => diffPageDoc(doc, mutatePageDoc(rng, doc)),
  same: (a, b) => jsonEqual(a.nodes, b.nodes) && jsonEqual(a.settings, b.settings),
};

const themeSpec: Spec<ThemeDoc, ThemeOp> = {
  initial: (rng) => randomThemeDoc(rng),
  apply: applyThemeOp,
  edit: (rng, doc) => diffThemeDoc(doc, mutateThemeDoc(rng, doc)),
  same: (a, b) => jsonEqual(a.json, b.json),
};

type ClientToRoom<O> = { kind: "sync" } | { kind: "ops"; ops: OpEnvelope<O>[] };
type RoomToClient<D, O> =
  | { kind: "snapshot"; version: number; state: D }
  | { kind: "ops"; fromVersion: number; ops: OpEnvelope<O>[]; clientId: string }
  | { kind: "reject"; ids: string[]; reason: string };

interface Peer<D, O extends AnyOp> {
  id: string;
  sync: DocSync<D, O>;
  undo: D[];
  connected: boolean;
  epoch: number;
  syncOutstanding: boolean;
}

interface Event {
  at: number;
  seq: number;
  run: () => void;
}

export interface ScenarioStats {
  failures: string[];
  opsSent: number;
  issued: number;
  resyncs: number;
  duplicateRejects: number;
  disconnects: number;
  rounds: number;
}

/** Runs one seeded scenario. Returns failure descriptions (empty when converged). */
export function runScenario<D, O extends AnyOp>(seed: number, spec: Spec<D, O>): ScenarioStats {
  const rng = createRng(seed);
  const stats: ScenarioStats = {
    failures: [],
    opsSent: 0,
    issued: 0,
    resyncs: 0,
    duplicateRejects: 0,
    disconnects: 0,
    rounds: 0,
  };
  const queue: Event[] = [];
  const linkTail = new Map<string, number>();
  let now = 0;
  let seq = 0;
  let idCounter = 0;

  const schedule = (link: string, delay: number, run: () => void): void => {
    const at = Math.max(now + delay, linkTail.get(link) ?? 0);
    linkTail.set(link, at);
    queue.push({ at, seq, run });
    seq += 1;
  };

  const drain = (until: number): void => {
    for (;;) {
      let best = -1;
      for (let i = 0; i < queue.length; i += 1) {
        const event = queue[i];
        if (!event || event.at > until) continue;
        const current = best >= 0 ? queue[best] : undefined;
        if (
          !current ||
          event.at < current.at ||
          (event.at === current.at && event.seq < current.seq)
        )
          best = i;
      }
      if (best < 0) return;
      const [event] = queue.splice(best, 1);
      if (!event) return;
      now = Math.max(now, event.at);
      event.run();
      checkConfirmedAgainstHistory();
    }
  };

  /** After every event: a ready client's confirmed state equals the room state at its version. */
  const checkConfirmedAgainstHistory = (): void => {
    for (const peer of all) {
      if (!peer.sync.ready) continue;
      const expected = history[peer.sync.version];
      if (expected === undefined || !spec.same(peer.sync.confirmed, expected)) {
        stats.failures.push(
          `seed ${seed} ${peer.id}: confirmed diverged at version ${peer.sync.version}`,
        );
        peer.sync.loadSnapshot(history[room.version] ?? room.state, room.version);
      }
    }
  };

  const room = new RoomDocState<D, O>({ apply: spec.apply, state: spec.initial(rng) });
  // history[v] is the room state at version v (after v accepted ops).
  const history: D[] = [room.state];
  // Every op a client issued must end up accepted by the room (no silent loss of user edits).
  const issued = new Set<string>();
  const accepted = new Set<string>();
  const peers = new Map<string, Peer<D, O>>();
  for (const id of CLIENTS) {
    peers.set(id, {
      id,
      sync: new DocSync<D, O>({ apply: spec.apply, createId: () => `${id}#${(idCounter += 1)}` }),
      undo: [],
      connected: false,
      epoch: 0,
      syncOutstanding: false,
    });
  }
  const all = [...peers.values()];

  const toRoom = (peer: Peer<D, O>, message: ClientToRoom<O>): void => {
    if (!peer.connected) return;
    const epoch = peer.epoch;
    schedule(`up:${peer.id}`, rng.range(0, 4), () => {
      if (!peer.connected || peer.epoch !== epoch) return; // socket closed: message lost
      roomReceive(peer, message, epoch);
    });
  };

  const toClient = (peer: Peer<D, O>, message: RoomToClient<D, O>, epoch: number): void => {
    if (!peer.connected || peer.epoch !== epoch) return;
    schedule(`down:${peer.id}`, rng.range(0, 4), () => {
      if (!peer.connected || peer.epoch !== epoch) return;
      clientReceive(peer, message);
    });
  };

  const roomReceive = (peer: Peer<D, O>, message: ClientToRoom<O>, epoch: number): void => {
    if (message.kind === "sync") {
      toClient(peer, { kind: "snapshot", version: room.version, state: room.state }, epoch);
      return;
    }
    const result = room.applyBatch(peer.id, message.ops);
    let running = history[result.fromVersion] ?? room.state;
    for (const envelope of result.accepted) {
      accepted.add(envelope.id);
      running = spec.apply(running, envelope.op);
      history.push(running);
    }
    if (result.accepted.length > 0 && !spec.same(running, room.state)) {
      stats.failures.push(`seed ${seed}: history replay disagrees with room state`);
    }
    if (result.accepted.length > 0) {
      for (const other of all) {
        toClient(
          other,
          { kind: "ops", fromVersion: result.fromVersion, ops: result.accepted, clientId: peer.id },
          other.epoch,
        );
      }
    }
    if (result.duplicates.length > 0) {
      stats.duplicateRejects += result.duplicates.length;
      toClient(peer, { kind: "reject", ids: result.duplicates, reason: "duplicate" }, epoch);
    }
  };

  const clientReceive = (peer: Peer<D, O>, message: RoomToClient<D, O>): void => {
    if (message.kind === "snapshot") {
      peer.sync.loadSnapshot(message.state, message.version);
      peer.syncOutstanding = false;
      resend(peer);
      return;
    }
    if (message.kind === "reject") {
      peer.sync.reject(message.ids);
      return;
    }
    const result = peer.sync.receiveOps(
      { fromVersion: message.fromVersion, ops: message.ops, clientId: message.clientId },
      peer.id,
    );
    if (result.needsResync) {
      if (!peer.syncOutstanding) requestSync(peer);
      return;
    }
    if (message.clientId === peer.id) {
      // Our own batch must acknowledge exactly its ops: none of them may stay pending.
      const echoed = new Set(message.ops.map((envelope) => envelope.id));
      if (peer.sync.pending.some((envelope) => echoed.has(envelope.id))) {
        stats.failures.push(`seed ${seed} ${peer.id}: own op still pending after its broadcast`);
      }
    }
    if (result.remoteOps.length > 0) {
      peer.undo = rebaseSnapshots(peer.undo, result.remoteOps, spec.apply);
    }
  };

  const requestSync = (peer: Peer<D, O>): void => {
    if (!peer.connected) return;
    peer.syncOutstanding = true;
    stats.resyncs += 1;
    toRoom(peer, { kind: "sync" });
  };

  const sendOps = (peer: Peer<D, O>, envelopes: OpEnvelope<O>[]): void => {
    for (let i = 0; i < envelopes.length; i += 200) {
      const chunk = envelopes.slice(i, i + 200);
      stats.opsSent += chunk.length;
      toRoom(peer, { kind: "ops", ops: chunk });
    }
  };

  const resend = (peer: Peer<D, O>): void => {
    if (!peer.sync.ready) return;
    sendOps(peer, peer.sync.unsentAfterReconnect());
  };

  const connect = (peer: Peer<D, O>): void => {
    peer.connected = true;
    peer.epoch += 1;
    peer.syncOutstanding = false;
    requestSync(peer);
  };

  const disconnect = (peer: Peer<D, O>): void => {
    peer.connected = false;
    peer.epoch += 1;
    peer.syncOutstanding = false;
    stats.disconnects += 1;
  };

  const localEdit = (peer: Peer<D, O>): void => {
    if (!peer.sync.ready) return;
    const before = peer.sync.displayed;
    const ops = spec.edit(rng, before);
    if (ops.length === 0) return;
    peer.undo.push(before);
    const envelopes = peer.sync.local(ops);
    for (const envelope of envelopes) issued.add(envelope.id);
    sendOps(peer, envelopes);
  };

  // Random phase: edits, disconnects, reconnects and forced resyncs, interleaved with delivery.
  for (const peer of all) connect(peer);
  for (let step = 0; step < STEPS; step += 1) {
    const peer = rng.pick(all);
    const roll = rng.next();
    if (roll < 0.4) localEdit(peer);
    else if (roll < 0.5) {
      if (peer.connected) disconnect(peer);
    } else if (roll < 0.6) {
      if (!peer.connected) connect(peer);
    } else if (roll < 0.65) {
      if (peer.connected) requestSync(peer);
    }
    now += rng.range(1, 3);
    drain(now);
  }

  // Quiescence: every client reconnects, then resends until acknowledged or rejected.
  let rounds = 0;
  for (; rounds < MAX_ROUNDS; rounds += 1) {
    for (const peer of all) {
      if (!peer.connected) connect(peer);
      else if (!peer.sync.ready && !peer.syncOutstanding) requestSync(peer);
      else resend(peer);
    }
    drain(Number.POSITIVE_INFINITY);
    if (all.every((peer) => peer.sync.ready && peer.sync.pending.length === 0)) break;
  }
  stats.rounds = rounds;

  for (const id of issued) {
    if (!accepted.has(id))
      stats.failures.push(`seed ${seed}: local op ${id} was never accepted by the room`);
  }
  stats.issued = issued.size;

  for (const peer of all) {
    const label = `seed ${seed} ${peer.id}`;
    if (!peer.sync.ready) {
      stats.failures.push(`${label}: never received a snapshot`);
      continue;
    }
    if (peer.sync.pending.length > 0) {
      stats.failures.push(`${label}: ${peer.sync.pending.length} ops still pending`);
    }
    if (peer.sync.version !== room.version) {
      stats.failures.push(`${label}: version ${peer.sync.version} != room ${room.version}`);
    }
    if (!spec.same(peer.sync.confirmed, room.state))
      stats.failures.push(`${label}: confirmed != room state`);
    if (!spec.same(peer.sync.displayed, room.state))
      stats.failures.push(`${label}: displayed != room state`);
  }
  return stats;
}

function runAll<D, O extends AnyOp>(
  spec: Spec<D, O>,
  scenarios: number,
  seedBase: number,
): ScenarioStats {
  const total: ScenarioStats = {
    failures: [],
    opsSent: 0,
    issued: 0,
    resyncs: 0,
    duplicateRejects: 0,
    disconnects: 0,
    rounds: 0,
  };
  for (let seed = seedBase; seed < seedBase + scenarios; seed += 1) {
    const stats = runScenario(seed, spec);
    total.failures.push(...stats.failures);
    total.opsSent += stats.opsSent;
    total.issued += stats.issued;
    total.resyncs += stats.resyncs;
    total.duplicateRejects += stats.duplicateRejects;
    total.disconnects += stats.disconnects;
    total.rounds = Math.max(total.rounds, stats.rounds);
  }
  return total;
}

describe("convergence simulation (room + 3 DocSync clients)", () => {
  it(`converges in ${PAGE_SCENARIOS} seeded page scenarios with disconnects, resends and resyncs`, () => {
    const total = runAll(pageSpec, PAGE_SCENARIOS, 1000);
    expect(total.failures.slice(0, 5)).toEqual([]);
    // The scenarios must actually exercise the hard paths.
    expect(total.issued).toBeGreaterThan(PAGE_SCENARIOS * 10);
    expect(total.disconnects).toBeGreaterThan(PAGE_SCENARIOS);
    expect(total.resyncs).toBeGreaterThan(PAGE_SCENARIOS);
    expect(total.duplicateRejects).toBeGreaterThan(0);
  });

  it(`converges in ${THEME_SCENARIOS} seeded theme scenarios`, () => {
    const total = runAll(themeSpec, THEME_SCENARIOS, 5000);
    expect(total.failures.slice(0, 5)).toEqual([]);
    expect(total.issued).toBeGreaterThan(THEME_SCENARIOS * 10);
    expect(total.disconnects).toBeGreaterThan(THEME_SCENARIOS);
  });

  it("the room rejects a resend of an applied op as a duplicate and does not apply it twice", () => {
    const room = new RoomDocState<PageDoc, PageOp>({ apply: applyPageOp, state: { nodes: [] } });
    const op: OpEnvelope<PageOp> = {
      id: "x1",
      op: {
        t: "node.insert",
        parentId: null,
        index: 0,
        node: { id: "00000000-0000-4000-8000-000000000001", type: "Box" },
      },
    };
    const first = room.applyBatch("c0", [op]);
    const second = room.applyBatch("c0", [op]);
    expect(first.accepted).toHaveLength(1);
    expect(second.accepted).toHaveLength(0);
    expect(second.duplicates).toEqual(["x1"]);
    expect(room.version).toBe(1);
    expect(room.state.nodes).toHaveLength(1);
  });
});
