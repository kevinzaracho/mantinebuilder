import { describe, expect, it } from "vite-plus/test";
import {
  canonicalJson,
  canonicalNode,
  getOwn,
  isWellFormedNode,
  jsonEqual,
  normalizePageDoc,
  setOwn,
} from "./canonical";
import type { PageNode } from "./types";

describe("jsonEqual", () => {
  it("ignores object keys whose value is undefined", () => {
    expect(jsonEqual({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(jsonEqual({ a: 1 }, { a: 2 })).toBe(false);
  });

  it("distinguishes arrays by order and length, and empty object from absent", () => {
    expect(jsonEqual([1, 2], [2, 1])).toBe(false);
    expect(jsonEqual([1], [1, 2])).toBe(false);
    expect(jsonEqual({}, undefined)).toBe(false);
    expect(jsonEqual(null, undefined)).toBe(false);
  });

  it("compares keys named __proto__ and constructor as ordinary own keys", () => {
    const a = JSON.parse('{"__proto__": {"x": 1}}') as Record<string, unknown>;
    const b = JSON.parse('{"__proto__": {"x": 1}}') as Record<string, unknown>;
    expect(jsonEqual(a, b)).toBe(true);
    expect(jsonEqual(a, {})).toBe(false);
    expect(jsonEqual({ constructor: 1 }, {})).toBe(false);
  });
});

describe("canonicalization", () => {
  it("drops undefined values, empty props, empty children and empty meta", () => {
    const messy = {
      id: "a",
      type: "Box",
      props: { color: undefined, size: "lg" },
      children: [],
      meta: { locked: undefined },
      extra: "dropped",
    } as unknown as PageNode;
    expect(canonicalNode(messy)).toStrictEqual({ id: "a", type: "Box", props: { size: "lg" } });
  });

  it("canonicalizes slot-held nodes recursively", () => {
    const node = {
      id: "a",
      type: "Box",
      props: { leftSection: { id: "s", type: "Icon", children: [], props: { c: undefined } } },
    } as unknown as PageNode;
    expect(canonicalNode(node)).toStrictEqual({
      id: "a",
      type: "Box",
      props: { leftSection: { id: "s", type: "Icon" } },
    });
  });

  it("never mutates its input", () => {
    const input = { id: "a", type: "Box", props: { x: undefined, y: 1 } } as unknown as PageNode;
    const snapshot = JSON.stringify(input);
    canonicalNode(input);
    expect(JSON.stringify(input)).toBe(snapshot);
    expect(Object.hasOwn(input.props ?? {}, "x")).toBe(true);
  });

  it("canonicalJson turns undefined array items into null and removes undefined object keys", () => {
    expect(canonicalJson({ a: undefined, b: [undefined, 1] })).toStrictEqual({ b: [null, 1] });
  });

  it("normalizePageDoc keeps settings, drops an undefined settings key", () => {
    expect(normalizePageDoc({ nodes: [], settings: undefined })).toStrictEqual({ nodes: [] });
    expect(
      normalizePageDoc({ nodes: [], settings: { canvas: { backgroundColor: "#fff" } } }),
    ).toStrictEqual({
      nodes: [],
      settings: { canvas: { backgroundColor: "#fff" } },
    });
  });
});

describe("own-property access", () => {
  it("getOwn ignores inherited keys, and setOwn creates an own __proto__ key", () => {
    expect(getOwn({}, "constructor")).toBeUndefined();
    expect(getOwn({}, "toString")).toBeUndefined();
    const target: Record<string, unknown> = {};
    setOwn(target, "__proto__", { polluted: true });
    expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
    expect(Object.hasOwn(target, "__proto__")).toBe(true);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });
});

describe("isWellFormedNode", () => {
  it("accepts nodes and rejects malformed shapes without throwing", () => {
    expect(isWellFormedNode({ id: "a", type: "Box" })).toBe(true);
    expect(isWellFormedNode({ id: "a" })).toBe(false);
    expect(isWellFormedNode({ id: "a", type: "Box", children: {} })).toBe(false);
    expect(isWellFormedNode({ id: "a", type: "Box", props: [] })).toBe(false);
    expect(isWellFormedNode({ id: "a", type: "Box", children: [null] })).toBe(false);
    expect(isWellFormedNode(null)).toBe(false);
    expect(isWellFormedNode("node")).toBe(false);
  });

  it("rejects a malformed slot-held node", () => {
    expect(
      isWellFormedNode({
        id: "a",
        type: "Box",
        props: { icon: { id: "s", type: "I", children: 5 } },
      }),
    ).toBe(false);
  });

  it("bounds recursion on a deeply nested payload", () => {
    let node: Record<string, unknown> = { id: "leaf", type: "Box" };
    for (let i = 0; i < 1000; i += 1) node = { id: `n${i}`, type: "Box", children: [node] };
    expect(() => isWellFormedNode(node)).not.toThrow();
    expect(isWellFormedNode(node)).toBe(false);
  });
});
