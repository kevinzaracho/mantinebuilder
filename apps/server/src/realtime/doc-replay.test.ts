import { describe, expect, it } from "vite-plus/test";
import { RoomDocState, type AnyOp, type OpEnvelope } from "@mantinebuilder/collab";
import { applyAnyOp, rehydrateRoom, type RoomState, type WalBatch } from "./doc-replay";

/** Seeded PRNG (mulberry32), so a failing scenario reproduces from its number. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(random: () => number, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("empty pick");
  return item;
}

const USERS = ["ana", "ben", "cy"] as const;

/** A theme op that changes state in a few ways (sets, nested sets, deletes, replace). */
function randomThemeOp(random: () => number): AnyOp {
  const key = `k${Math.floor(random() * 4)}`;
  const roll = random();
  if (roll < 0.05) return { t: "theme.replace", json: { [key]: Math.floor(random() * 9) } };
  const path = random() < 0.3 ? [key, `n${Math.floor(random() * 2)}`] : [key];
  if (roll < 0.2) return { t: "theme.set", path };
  return { t: "theme.set", path, value: Math.floor(random() * 100) };
}

/**
 * A page op over a small pool of node ids. A target may be gone already, and then the op is a
 * no-op, as the applier defines. Insert, move and remove are not idempotent, so re-applying a
 * logged batch changes the page.
 */
function randomPageOp(random: () => number, nodeIds: string[], nextId: () => string): AnyOp {
  const roll = random();
  if (roll < 0.4 || nodeIds.length === 0) {
    const id = nextId();
    nodeIds.push(id);
    return {
      t: "node.insert",
      parentId: null,
      index: Math.floor(random() * 3),
      node: { id, type: "Text" },
    };
  }
  const target = pick(random, nodeIds);
  if (roll < 0.6)
    return { t: "node.move", nodeId: target, parentId: null, index: Math.floor(random() * 3) };
  if (roll < 0.7) return { t: "node.remove", nodeId: target };
  return { t: "node.props", nodeId: target, set: { children: `v${Math.floor(random() * 5)}` } };
}

interface ScenarioTotals {
  evictions: number;
  duplicates: number;
}

/**
 * The room keeps its dedupe window and its batch log across flushes and evictions. Random
 * batches (some of them resends), flushes and evictions run against two rooms in parallel: one
 * that is never evicted, and one rebuilt from D1 plus the log at every eviction. Both must agree
 * on state, version and every answer about duplicates.
 */
function runScenarios(kind: "theme" | "page", count: number): ScenarioTotals {
  const WINDOW = 8;
  const totals: ScenarioTotals = { evictions: 0, duplicates: 0 };
  const initial: RoomState = kind === "theme" ? { json: {} } : { nodes: [] };

  for (let scenario = 1; scenario <= count; scenario += 1) {
    const random = seeded(scenario * 7919 + (kind === "page" ? 1 : 0));
    const live = new RoomDocState<RoomState, AnyOp>({
      apply: applyAnyOp,
      state: initial,
      dedupeWindow: WINDOW,
    });
    let copy: RoomDocState<RoomState, AnyOp> | null = null;
    let log: WalBatch[] = [];
    let stored: RoomState = initial;
    let flushed = 0;
    let counter = 0;
    const nodeIds: string[] = [];
    const nextId = () => `node-${++counter}`;
    const sent: Array<{ user: string; envelope: OpEnvelope<AnyOp> }> = [];

    for (let step = 0; step < 80; step += 1) {
      const roll = random();

      if (roll < 0.55) {
        const user = pick(random, USERS);
        const envelopes: OpEnvelope<AnyOp>[] = [];
        const size = 1 + Math.floor(random() * 3);
        for (let index = 0; index < size; index += 1) {
          const earlier = sent.filter((entry) => entry.user === user);
          if (earlier.length > 0 && random() < 0.15) {
            // A resend of an op this user already had accepted (reconnect after a lost ack).
            envelopes.push(pick(random, earlier).envelope);
          } else {
            counter += 1;
            const op =
              kind === "theme" ? randomThemeOp(random) : randomPageOp(random, nodeIds, nextId);
            envelopes.push({ id: `${user}-${counter}`, op });
          }
        }

        const result = live.applyBatch(user, envelopes);
        totals.duplicates += result.duplicates.length;
        if (copy) {
          const mirrored = copy.applyBatch(user, envelopes);
          expect(mirrored.fromVersion).toBe(result.fromVersion);
          expect(mirrored.duplicates).toEqual(result.duplicates);
          expect(mirrored.accepted.map((entry) => entry.id)).toEqual(
            result.accepted.map((entry) => entry.id),
          );
        }
        if (result.accepted.length > 0) {
          log = [
            ...log,
            {
              fromVersion: result.fromVersion,
              toVersion: result.fromVersion + result.accepted.length,
              dedupeKey: user,
              userId: user,
              ops: result.accepted,
            },
          ];
        }
        for (const envelope of envelopes) sent.push({ user, envelope });
      } else if (roll < 0.75) {
        // Flush: D1 takes the state, and the log keeps only the duplicate window (room-store).
        stored = live.state;
        flushed = live.version;
        log = log.filter((batch) => batch.toVersion > flushed - WINDOW);
      } else if (roll < 0.9) {
        // Eviction: the next copy is rebuilt from D1 and the log alone.
        copy = rehydrateRoom({
          state: stored,
          flushedVersion: flushed,
          batches: log,
          dedupeWindow: WINDOW,
        });
        totals.evictions += 1;
        expect(copy.version).toBe(live.version);
        expect(copy.state).toEqual(live.state);
      }
    }

    if (copy) {
      expect(copy.state).toEqual(live.state);
      expect(copy.version).toBe(live.version);
    }
  }
  return totals;
}

describe("rehydrateRoom matches a room that stayed in memory", () => {
  it("agrees with the live room over 200 seeded theme scenarios", () => {
    const totals = runScenarios("theme", 200);
    expect(totals.evictions).toBeGreaterThan(300);
    expect(totals.duplicates).toBeGreaterThan(50);
  });

  it("agrees with the live room over 200 seeded page scenarios (insert, move, remove, props)", () => {
    const totals = runScenarios("page", 200);
    expect(totals.evictions).toBeGreaterThan(300);
    expect(totals.duplicates).toBeGreaterThan(50);
  });

  it("starts from the flushed state with no log", () => {
    const room = rehydrateRoom({
      state: { json: { primary: "teal" } },
      flushedVersion: 7,
      batches: [],
      dedupeWindow: 10,
    });
    expect(room.version).toBe(7);
    expect(room.state).toEqual({ json: { primary: "teal" } });
    expect(room.dirty).toBe(false);
  });

  it("applies the batches after the flushed version and only answers duplicates for the older ones", () => {
    const op = (id: string, path: string[], value: number): OpEnvelope<AnyOp> => ({
      id,
      op: { t: "theme.set", path, value },
    });
    const before: WalBatch = {
      fromVersion: 0,
      toVersion: 2,
      dedupeKey: "ana",
      userId: "ana",
      ops: [op("a1", ["x"], 1), op("a2", ["y"], 2)],
    };
    const after: WalBatch = {
      fromVersion: 2,
      toVersion: 3,
      dedupeKey: "ana",
      userId: "ana",
      ops: [op("a3", ["z"], 3)],
    };
    const room = rehydrateRoom({
      state: { json: { x: 1, y: 2 } },
      flushedVersion: 2,
      batches: [before, after],
      dedupeWindow: 10,
    });
    expect(room.version).toBe(3);
    expect(room.state).toEqual({ json: { x: 1, y: 2, z: 3 } });
    // The batch before the flush is not applied again, but it still answers as a duplicate.
    const resend = room.applyBatch("ana", [op("a1", ["x"], 9)]);
    expect(resend.duplicates).toEqual(["a1"]);
    expect(room.state).toEqual({ json: { x: 1, y: 2, z: 3 } });
  });

  it("refuses a log with a gap or one that starts after the flushed version", () => {
    const op = (id: string): OpEnvelope<AnyOp> => ({
      id,
      op: { t: "theme.set", path: ["k"], value: 1 },
    });
    expect(() =>
      rehydrateRoom({
        state: { json: {} },
        flushedVersion: 0,
        batches: [
          { fromVersion: 0, toVersion: 1, dedupeKey: "u", userId: "u", ops: [op("1")] },
          { fromVersion: 2, toVersion: 3, dedupeKey: "u", userId: "u", ops: [op("2")] },
        ],
        dedupeWindow: 10,
      }),
    ).toThrow(/WAL gap/);
    expect(() =>
      rehydrateRoom({
        state: { json: {} },
        flushedVersion: 0,
        batches: [{ fromVersion: 5, toVersion: 6, dedupeKey: "u", userId: "u", ops: [op("3")] }],
        dedupeWindow: 10,
      }),
    ).toThrow(/after the flushed version/);
  });
});
