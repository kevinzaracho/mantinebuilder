import { describe, expect, it } from "vite-plus/test";
import { canonicalJson, jsonEqual } from "./canonical";
import { applyThemeOp, applyThemeOps, diffThemeDoc } from "./theme-ops";
import { deepFreeze } from "./testing/freeze";
import { mutateThemeDoc, randomThemeDoc, randomThemeOp } from "./testing/gen";
import { createRng } from "./testing/rng";
import type { ThemeDoc, ThemeOp } from "./types";

const theme = (json: Record<string, unknown>): ThemeDoc => ({ json });

describe("applyThemeOp: theme.set", () => {
  it("sets a value, creating intermediate objects as needed", () => {
    const next = applyThemeOp(theme({}), {
      t: "theme.set",
      path: ["colors", "brand", 0],
      value: "#fff",
    });
    expect(next.json).toStrictEqual({ colors: { brand: { "0": "#fff" } } });
  });

  it("deletes a key when value is undefined, without pruning parents", () => {
    const base = theme({ colors: { brand: "#000" } });
    expect(applyThemeOp(base, { t: "theme.set", path: ["colors", "brand"] }).json).toStrictEqual({
      colors: {},
    });
  });

  it("is a no-op when deleting a missing key or path (no parents are created)", () => {
    const base = theme({ colors: { brand: "#000" } });
    expect(applyThemeOp(base, { t: "theme.set", path: ["missing", "x"] })).toBe(base);
    expect(applyThemeOp(base, { t: "theme.set", path: ["colors", "gone"] })).toBe(base);
  });

  it("treats arrays as values: a whole array is replaced, never merged", () => {
    const base = theme({ shades: ["a", "b"] });
    expect(
      applyThemeOp(base, { t: "theme.set", path: ["shades"], value: ["x"] }).json,
    ).toStrictEqual({ shades: ["x"] });
  });

  it("replaces a primitive on the path with an object when it must go deeper", () => {
    const base = theme({ fontFamily: "Inter" });
    expect(
      applyThemeOp(base, { t: "theme.set", path: ["fontFamily", "body"], value: "Mono" }).json,
    ).toStrictEqual({
      fontFamily: { body: "Mono" },
    });
  });

  it("is a no-op for an empty or malformed path", () => {
    const base = theme({ a: 1 });
    expect(applyThemeOp(base, { t: "theme.set", path: [], value: 2 })).toBe(base);
    expect(
      applyThemeOp(base, { t: "theme.set", path: [true as unknown as string], value: 2 }),
    ).toBe(base);
  });
});

describe("applyThemeOp: theme.replace and totality", () => {
  it("replaces the whole json", () => {
    expect(
      applyThemeOp(theme({ a: 1 }), { t: "theme.replace", json: { b: 2 } }).json,
    ).toStrictEqual({ b: 2 });
  });

  it("ignores unknown or malformed ops", () => {
    const base = theme({ a: 1 });
    expect(applyThemeOp(base, { t: "bogus" } as unknown as ThemeOp)).toBe(base);
    expect(applyThemeOp(base, null as unknown as ThemeOp)).toBe(base);
  });

  it("never mutates deep-frozen inputs", () => {
    const base = deepFreeze(theme({ colors: { brand: { 50: "#fff" } }, radius: 4 }));
    const ops = deepFreeze<ThemeOp[]>([
      { t: "theme.set", path: ["colors", "brand", "50"], value: "#000" },
      { t: "theme.set", path: ["radius"] },
      { t: "theme.set", path: ["spacing", "xs"], value: { nested: true } },
    ]);
    expect(() => applyThemeOps(base, ops)).not.toThrow();
  });
});

describe("diffThemeDoc", () => {
  it("returns no ops for equal docs", () => {
    expect(diffThemeDoc(theme({ a: { b: [1, 2] } }), theme({ a: { b: [1, 2] } }))).toEqual([]);
  });

  it("recurses into objects so a single leaf change is a single op", () => {
    const ops = diffThemeDoc(
      theme({ colors: { brand: "#000", other: "#111" } }),
      theme({ colors: { brand: "#fff", other: "#111" } }),
    );
    expect(ops).toEqual([{ t: "theme.set", path: ["colors", "brand"], value: "#fff" }]);
  });

  it("emits deletes for removed keys and whole values for changed arrays", () => {
    const ops = diffThemeDoc(theme({ a: 1, list: [1] }), theme({ list: [1, 2] }));
    expect(ops).toEqual([
      { t: "theme.set", path: ["a"] },
      { t: "theme.set", path: ["list"], value: [1, 2] },
    ]);
  });

  it("round-trips for 2 000 seeded theme pairs (edits and unrelated docs)", () => {
    const failures: string[] = [];
    for (let seed = 0; seed < 2000; seed += 1) {
      const rng = createRng(seed);
      const before = deepFreeze(randomThemeDoc(rng));
      const after = deepFreeze(
        rng.chance(0.85) ? mutateThemeDoc(rng, before) : randomThemeDoc(rng),
      );
      const ops = diffThemeDoc(before, after);
      const result = applyThemeOps(before, ops);
      if (!jsonEqual(result.json, after.json)) failures.push(`seed ${seed}: mismatch`);
      if (!jsonEqual(result.json, canonicalJson(after.json)))
        failures.push(`seed ${seed}: not canonical`);
      // Reverse direction must also round-trip.
      const back = applyThemeOps(after, diffThemeDoc(after, before));
      if (!jsonEqual(back.json, before.json)) failures.push(`seed ${seed}: reverse mismatch`);
    }
    expect(failures).toEqual([]);
  });

  it("applying random theme ops never throws and keeps json an object", () => {
    const rng = createRng(4242);
    let doc = randomThemeDoc(rng);
    for (let i = 0; i < 5000; i += 1) {
      doc = applyThemeOp(doc, randomThemeOp(rng));
      expect(typeof doc.json).toBe("object");
    }
  });
});
