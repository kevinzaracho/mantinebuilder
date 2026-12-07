import { describe, expect, it } from "vite-plus/test";
import { DocSync } from "./sync";
import type { OpEnvelope, ThemeOp } from "./types";

// A toy counter document. DocSync requires O extends AnyOp, so the op type is a ThemeOp here.
type Op = ThemeOp;
const applyTheme = (doc: { n: number }, op: Op): { n: number } => {
  if (op.t === "theme.replace") return { n: Number(op.json["n"] ?? 0) };
  return { n: doc.n + Number(op.value ?? 0) };
};

let counter = 0;
const newSync = (): DocSync<{ n: number }, Op> =>
  new DocSync<{ n: number }, Op>({ apply: applyTheme, createId: () => `id${(counter += 1)}` });

const add = (value: number): Op => ({ t: "theme.set", path: ["n"], value });
const env = (id: string, op: Op): OpEnvelope<Op> => ({ id, op });

describe("DocSync before the first snapshot", () => {
  it("reports not ready and throws on reads and local edits", () => {
    const sync = newSync();
    expect(sync.ready).toBe(false);
    expect(() => sync.confirmed).toThrow();
    expect(() => sync.displayed).toThrow();
    expect(() => sync.local([add(1)])).toThrow();
  });

  it("asks for a resync on any received batch", () => {
    const sync = newSync();
    expect(
      sync.receiveOps({ fromVersion: 0, ops: [env("x", add(1))], clientId: "other" }, "me"),
    ).toEqual({
      applied: false,
      needsResync: true,
      remoteOps: [],
    });
  });
});

describe("DocSync after a snapshot", () => {
  it("shows confirmed state with pending ops applied on top", () => {
    const sync = newSync();
    sync.loadSnapshot({ n: 10 }, 4);
    expect(sync.displayed).toEqual({ n: 10 });
    const sent = sync.local([add(5), add(2)]);
    expect(sent.map((e) => e.op)).toEqual([add(5), add(2)]);
    expect(sync.displayed).toEqual({ n: 17 });
    expect(sync.confirmed).toEqual({ n: 10 });
    expect(sync.pending).toHaveLength(2);
  });

  it("applies a remote batch, advances the version, and returns the remote ops", () => {
    const sync = newSync();
    sync.loadSnapshot({ n: 0 }, 0);
    sync.local([add(100)]);
    const result = sync.receiveOps(
      { fromVersion: 0, ops: [env("r1", add(1)), env("r2", add(2))], clientId: "other" },
      "me",
    );
    expect(result).toEqual({ applied: true, needsResync: false, remoteOps: [add(1), add(2)] });
    expect(sync.version).toBe(2);
    expect(sync.confirmed).toEqual({ n: 3 });
    expect(sync.displayed).toEqual({ n: 103 });
  });

  it("acknowledges its own batch: those ops leave pending and are not returned as remote", () => {
    const sync = newSync();
    sync.loadSnapshot({ n: 0 }, 0);
    const [first, second] = sync.local([add(1), add(2)]);
    expect(first && second).toBeTruthy();
    const result = sync.receiveOps(
      { fromVersion: 0, ops: [first!, second!], clientId: "me" },
      "me",
    );
    expect(result.remoteOps).toEqual([]);
    expect(sync.pending).toEqual([]);
    expect(sync.confirmed).toEqual({ n: 3 });
    expect(sync.displayed).toEqual({ n: 3 });
  });

  it("does nothing and requests a resync when fromVersion does not match", () => {
    const sync = newSync();
    sync.loadSnapshot({ n: 0 }, 5);
    const before = sync.displayed;
    const result = sync.receiveOps(
      { fromVersion: 4, ops: [env("r", add(1))], clientId: "other" },
      "me",
    );
    expect(result).toEqual({ applied: false, needsResync: true, remoteOps: [] });
    expect(sync.version).toBe(5);
    expect(sync.displayed).toBe(before);
  });

  it("keeps pending ops across a new snapshot", () => {
    const sync = newSync();
    sync.loadSnapshot({ n: 0 }, 0);
    sync.local([add(7)]);
    sync.loadSnapshot({ n: 50 }, 9);
    expect(sync.version).toBe(9);
    expect(sync.pending).toHaveLength(1);
    expect(sync.displayed).toEqual({ n: 57 });
  });

  it("drops rejected ops by id and leaves the rest pending", () => {
    const sync = newSync();
    sync.loadSnapshot({ n: 0 }, 0);
    const [keep, drop] = sync.local([add(1), add(2)]);
    sync.reject([drop?.id ?? "missing"]);
    expect(sync.pending.map((e) => e.id)).toEqual([keep?.id]);
    expect(sync.displayed).toEqual({ n: 1 });
    sync.reject(["unknown"]);
    expect(sync.pending).toHaveLength(1);
  });

  it("returns a copy of pending ops for resending after reconnect", () => {
    const sync = newSync();
    sync.loadSnapshot({ n: 0 }, 0);
    sync.local([add(1)]);
    const copy = sync.unsentAfterReconnect();
    copy.pop();
    expect(sync.pending).toHaveLength(1);
  });

  it("notifies subscribers on every change until unsubscribed", () => {
    const sync = newSync();
    const seen: number[] = [];
    const stop = sync.subscribe((doc) => seen.push(doc.n));
    sync.loadSnapshot({ n: 1 }, 0);
    sync.local([add(1)]);
    stop();
    sync.loadSnapshot({ n: 9 }, 1);
    expect(seen).toEqual([1, 2]);
  });

  it("uses crypto.randomUUID for op ids by default", () => {
    const sync = new DocSync<{ n: number }, Op>({ apply: applyTheme });
    sync.loadSnapshot({ n: 0 }, 0);
    const [envelope] = sync.local([add(1)]);
    expect(envelope?.id).toMatch(/^[0-9a-f-]{36}$/);
  });
});
