import { describe, expect, it } from "vite-plus/test";
import { RoomDocState } from "./room";
import { applyThemeOp } from "./theme-ops";
import type { OpEnvelope, ThemeDoc, ThemeOp } from "./types";

const set = (id: string, value: number): OpEnvelope<ThemeOp> => ({
  id,
  op: { t: "theme.set", path: [id], value },
});

const make = (dedupeWindow?: number): RoomDocState<ThemeDoc, ThemeOp> =>
  new RoomDocState<ThemeDoc, ThemeOp>({
    apply: applyThemeOp,
    state: { json: {} },
    ...(dedupeWindow === undefined ? {} : { dedupeWindow }),
  });

describe("RoomDocState", () => {
  it("applies ops in arrival order and bumps the version once per accepted op", () => {
    const room = make();
    const result = room.applyBatch("c1", [set("a", 1), set("b", 2)]);
    expect(result.fromVersion).toBe(0);
    expect(result.accepted.map((e) => e.id)).toEqual(["a", "b"]);
    expect(result.duplicates).toEqual([]);
    expect(room.version).toBe(2);
    expect(room.state.json).toEqual({ a: 1, b: 2 });
  });

  it("skips ops it has already applied from the same client (resend)", () => {
    const room = make();
    room.applyBatch("c1", [set("a", 1)]);
    const again = room.applyBatch("c1", [set("a", 1), set("b", 2)]);
    expect(again.duplicates).toEqual(["a"]);
    expect(again.accepted.map((e) => e.id)).toEqual(["b"]);
    expect(room.version).toBe(2);
  });

  it("treats the same op id from different clients as different ops", () => {
    const room = make();
    room.applyBatch("c1", [set("x", 1)]);
    const other = room.applyBatch("c2", [set("x", 2)]);
    expect(other.duplicates).toEqual([]);
    expect(room.version).toBe(2);
  });

  it("does not confuse client ids that contain separators", () => {
    const room = make();
    room.applyBatch("a:b", [set("c", 1)]);
    const other = room.applyBatch("a", [set("b:c", 2)]);
    expect(other.duplicates).toEqual([]);
  });

  it("forgets the oldest ids beyond the dedupe window", () => {
    const room = make(2);
    room.applyBatch("c1", [set("a", 1), set("b", 2), set("c", 3)]);
    // "a" has been evicted, so a resend of it is applied again (window of 2 remembers b and c).
    const resend = room.applyBatch("c1", [set("a", 1), set("c", 3)]);
    expect(resend.accepted.map((e) => e.id)).toEqual(["a"]);
    expect(resend.duplicates).toEqual(["c"]);
  });

  it("tracks dirty state since the last markClean", () => {
    const room = make();
    expect(room.dirty).toBe(false);
    room.applyBatch("c1", []);
    expect(room.dirty).toBe(false);
    room.applyBatch("c1", [set("a", 1)]);
    expect(room.dirty).toBe(true);
    room.markClean();
    expect(room.dirty).toBe(false);
  });

  it("starts from a given state and version", () => {
    const room = new RoomDocState<ThemeDoc, ThemeOp>({
      apply: applyThemeOp,
      state: { json: { z: 1 } },
      version: 40,
    });
    expect(room.version).toBe(40);
    expect(room.applyBatch("c", [set("a", 1)]).fromVersion).toBe(40);
  });

  it("rejects an invalid dedupe window", () => {
    expect(() => make(0)).toThrow(RangeError);
    expect(() => make(1.5)).toThrow(RangeError);
  });
});
