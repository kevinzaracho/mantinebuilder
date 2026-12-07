import { describe, expect, it } from "vite-plus/test";
import { applyPageOp, applyPageOps, collectIds, findNode, findParent } from "./page-ops";
import { deepFreeze } from "./testing/freeze";
import { checkCanonicalPageDoc } from "./testing/invariants";
import { createRng } from "./testing/rng";
import { randomPageOp } from "./testing/gen";
import type { PageDoc, PageNode, PageOp } from "./types";

// Small builders. Ids are short strings; the ops do not require UUIDs.
const leaf = (id: string, extra: Partial<PageNode> = {}): PageNode => ({
  id,
  type: "Box",
  ...extra,
});
const doc = (nodes: PageNode[], settings?: PageDoc["settings"]): PageDoc =>
  settings === undefined ? { nodes } : { nodes, settings };

const ids = (nodes: readonly PageNode[]): string[] => nodes.map((node) => node.id);

describe("applyPageOp: node.insert", () => {
  it("inserts a root node at an index and clamps out-of-range indexes", () => {
    const base = doc([leaf("a"), leaf("b")]);
    expect(
      ids(applyPageOp(base, { t: "node.insert", parentId: null, index: 1, node: leaf("x") }).nodes),
    ).toEqual(["a", "x", "b"]);
    expect(
      ids(
        applyPageOp(base, { t: "node.insert", parentId: null, index: -5, node: leaf("x") }).nodes,
      ),
    ).toEqual(["x", "a", "b"]);
    expect(
      ids(
        applyPageOp(base, { t: "node.insert", parentId: null, index: 99, node: leaf("x") }).nodes,
      ),
    ).toEqual(["a", "b", "x"]);
    expect(
      ids(
        applyPageOp(base, { t: "node.insert", parentId: null, index: Number.NaN, node: leaf("x") })
          .nodes,
      ),
    ).toEqual(["a", "b", "x"]);
  });

  it("inserts into the children of a node, including one held in a slot", () => {
    const base = doc([
      leaf("p", { children: [leaf("c1")] }),
      leaf("q", { props: { icon: leaf("s", { children: [] }) } }),
    ]);
    const child = applyPageOp(base, { t: "node.insert", parentId: "p", index: 0, node: leaf("n") });
    expect(findNode(child, "p")?.children?.map((c) => c.id)).toEqual(["n", "c1"]);
    const inSlot = applyPageOp(base, {
      t: "node.insert",
      parentId: "s",
      index: 0,
      node: leaf("n"),
    });
    expect(findNode(inSlot, "s")?.children?.map((c) => c.id)).toEqual(["n"]);
  });

  it("is a no-op (same object) when the node id already exists anywhere, including slots", () => {
    const base = doc([leaf("a", { props: { leftSection: leaf("s") } })]);
    expect(applyPageOp(base, { t: "node.insert", parentId: null, index: 0, node: leaf("a") })).toBe(
      base,
    );
    expect(applyPageOp(base, { t: "node.insert", parentId: null, index: 0, node: leaf("s") })).toBe(
      base,
    );
  });

  it("is a no-op when the payload repeats an id", () => {
    const base = doc([leaf("a")]);
    const payload = leaf("x", { children: [leaf("y"), leaf("y")] });
    expect(applyPageOp(base, { t: "node.insert", parentId: null, index: 0, node: payload })).toBe(
      base,
    );
  });

  it("is a no-op when the parent does not exist", () => {
    const base = doc([leaf("a")]);
    expect(
      applyPageOp(base, { t: "node.insert", parentId: "nope", index: 0, node: leaf("x") }),
    ).toBe(base);
  });
});

describe("applyPageOp: node.remove", () => {
  it("removes a subtree from the root, from children, and from a slot (key deleted)", () => {
    const base = doc([
      leaf("a", { children: [leaf("b", { children: [leaf("c")] })], props: { icon: leaf("s") } }),
    ]);
    const noChild = applyPageOp(base, { t: "node.remove", nodeId: "b" });
    expect(collectIds(noChild.nodes)).toEqual(["a", "s"]);
    const noSlot = applyPageOp(base, { t: "node.remove", nodeId: "s" });
    expect(noSlot.nodes[0]?.props).toBeUndefined();
    expect(collectIds(noSlot.nodes)).toEqual(["a", "b", "c"]);
    expect(collectIds(applyPageOp(base, { t: "node.remove", nodeId: "a" }).nodes)).toEqual([]);
  });

  it("is a no-op for a missing node", () => {
    const base = doc([leaf("a")]);
    expect(applyPageOp(base, { t: "node.remove", nodeId: "zzz" })).toBe(base);
  });

  it("normalizes an emptied children list to absent", () => {
    const base = doc([leaf("a", { children: [leaf("b")] })]);
    const next = applyPageOp(base, { t: "node.remove", nodeId: "b" });
    expect(next.nodes[0]).toStrictEqual({ id: "a", type: "Box" });
  });
});

describe("applyPageOp: node.move", () => {
  it("moves a node between root and children", () => {
    const base = doc([leaf("a", { children: [leaf("c")] }), leaf("b")]);
    const toRoot = applyPageOp(base, { t: "node.move", nodeId: "c", parentId: null, index: 1 });
    expect(ids(toRoot.nodes)).toEqual(["a", "c", "b"]);
    expect(findNode(toRoot, "a")?.children).toBeUndefined();
    const toChild = applyPageOp(base, { t: "node.move", nodeId: "b", parentId: "a", index: 0 });
    expect(findNode(toChild, "a")?.children?.map((c) => c.id)).toEqual(["b", "c"]);
  });

  it("uses the index computed after removing the node (same parent reorder)", () => {
    const base = doc([leaf("a"), leaf("b"), leaf("c")]);
    expect(
      ids(applyPageOp(base, { t: "node.move", nodeId: "a", parentId: null, index: 2 }).nodes),
    ).toEqual(["b", "c", "a"]);
    expect(
      ids(applyPageOp(base, { t: "node.move", nodeId: "c", parentId: null, index: 0 }).nodes),
    ).toEqual(["c", "a", "b"]);
  });

  it("moves a slot-held node into the children of another node (slot key removed)", () => {
    const base = doc([leaf("p", { props: { leftSection: leaf("s") } }), leaf("q")]);
    const next = applyPageOp(base, { t: "node.move", nodeId: "s", parentId: "q", index: 0 });
    expect(findNode(next, "p")?.props).toBeUndefined();
    expect(findNode(next, "q")?.children?.map((c) => c.id)).toEqual(["s"]);
  });

  it("is a no-op when moving a node into itself or into one of its descendants", () => {
    const base = doc([
      leaf("a", {
        children: [leaf("b", { children: [leaf("c")] })],
        props: { icon: leaf("s", { children: [leaf("t")] }) },
      }),
    ]);
    expect(applyPageOp(base, { t: "node.move", nodeId: "a", parentId: "a", index: 0 })).toBe(base);
    expect(applyPageOp(base, { t: "node.move", nodeId: "a", parentId: "c", index: 0 })).toBe(base);
    expect(applyPageOp(base, { t: "node.move", nodeId: "a", parentId: "t", index: 0 })).toBe(base);
    expect(applyPageOp(base, { t: "node.move", nodeId: "s", parentId: "t", index: 0 })).toBe(base);
  });

  it("is a no-op when the node or the new parent does not exist", () => {
    const base = doc([leaf("a")]);
    expect(applyPageOp(base, { t: "node.move", nodeId: "x", parentId: null, index: 0 })).toBe(base);
    expect(applyPageOp(base, { t: "node.move", nodeId: "a", parentId: "x", index: 0 })).toBe(base);
  });
});

describe("applyPageOp: node.props", () => {
  it("sets and unsets plain props, and removes props when it becomes empty", () => {
    const base = doc([leaf("a", { props: { color: "red", size: "lg" } })]);
    const next = applyPageOp(base, {
      t: "node.props",
      nodeId: "a",
      set: { color: "blue", p: 4 },
      unset: ["size"],
    });
    expect(next.nodes[0]?.props).toStrictEqual({ color: "blue", p: 4 });
    const cleared = applyPageOp(base, { t: "node.props", nodeId: "a", unset: ["color", "size"] });
    expect(cleared.nodes[0]).toStrictEqual({ id: "a", type: "Box" });
  });

  it("writes a slot value (a node) and replaces a slot with a node of the same id", () => {
    const base = doc([leaf("a", { props: { leftSection: leaf("s", { props: { color: "x" } }) } })]);
    const replaced = applyPageOp(base, {
      t: "node.props",
      nodeId: "a",
      set: { leftSection: leaf("s", { props: { color: "y" } }) },
    });
    expect(findNode(replaced, "s")?.props).toStrictEqual({ color: "y" });
    expect(collectIds(replaced.nodes)).toEqual(["a", "s"]);
  });

  it("is a no-op when a slot value would duplicate an existing id", () => {
    const base = doc([leaf("a"), leaf("b")]);
    expect(applyPageOp(base, { t: "node.props", nodeId: "a", set: { icon: leaf("b") } })).toBe(
      base,
    );
  });

  it("is a no-op when the target node does not exist", () => {
    const base = doc([leaf("a")]);
    expect(applyPageOp(base, { t: "node.props", nodeId: "x", set: { color: "red" } })).toBe(base);
  });
});

describe("applyPageOp: node.meta and node.type", () => {
  it("sets and unsets meta and normalizes empty meta away", () => {
    const base = doc([leaf("a", { meta: { locked: true, label: "L" } })]);
    expect(
      applyPageOp(base, { t: "node.meta", nodeId: "a", set: { locked: false }, unset: ["label"] })
        .nodes[0],
    ).toStrictEqual({
      id: "a",
      type: "Box",
      meta: { locked: false },
    });
    expect(
      applyPageOp(base, { t: "node.meta", nodeId: "a", unset: ["locked", "label"] }).nodes[0],
    ).toStrictEqual({
      id: "a",
      type: "Box",
    });
  });

  it("changes the type, and ignores an empty type", () => {
    const base = doc([leaf("a")]);
    expect(applyPageOp(base, { t: "node.type", nodeId: "a", type: "Text" }).nodes[0]?.type).toBe(
      "Text",
    );
    expect(applyPageOp(base, { t: "node.type", nodeId: "a", type: "" })).toBe(base);
  });
});

describe("applyPageOp: page.settings and page.replace", () => {
  it("sets settings, and removes them when settings is undefined", () => {
    const base = doc([leaf("a")]);
    const withSettings = applyPageOp(base, {
      t: "page.settings",
      settings: { canvas: { backgroundColor: "#fff" } },
    });
    expect(withSettings.settings).toStrictEqual({ canvas: { backgroundColor: "#fff" } });
    const without = applyPageOp(withSettings, { t: "page.settings", settings: undefined });
    expect("settings" in without).toBe(false);
  });

  it("replaces the whole tree and refuses a replacement with duplicate ids", () => {
    const base = doc([leaf("a")]);
    expect(
      ids(applyPageOp(base, { t: "page.replace", nodes: [leaf("x"), leaf("y")] }).nodes),
    ).toEqual(["x", "y"]);
    expect(applyPageOp(base, { t: "page.replace", nodes: [leaf("x"), leaf("x")] })).toBe(base);
  });
});

describe("applyPageOp: totality and immutability", () => {
  it("returns the same doc for unknown or malformed ops", () => {
    const base = doc([leaf("a")]);
    const bad = [
      { t: "node.teleport", nodeId: "a" },
      { t: "node.move", nodeId: 7, parentId: null, index: 0 },
      { t: "node.insert", parentId: null, index: 0, node: null },
      { t: "node.props", nodeId: "a", set: 42 },
      { t: "node.props", nodeId: "a", unset: "color" },
      { t: "node.type", nodeId: "a", type: 3 },
    ] as unknown as PageOp[];
    for (const op of bad) expect(applyPageOp(base, op)).toBe(base);
    expect(applyPageOp(base, null as unknown as PageOp)).toBe(base);
  });

  it("never mutates a deep-frozen doc or op", () => {
    const base = deepFreeze(
      doc([leaf("a", { children: [leaf("b")], props: { icon: leaf("s") } })]),
    );
    const ops = deepFreeze<PageOp[]>([
      { t: "node.move", nodeId: "b", parentId: "s", index: 0 },
      { t: "node.props", nodeId: "a", set: { color: "red" }, unset: ["icon"] },
      { t: "node.remove", nodeId: "s" },
      { t: "node.insert", parentId: null, index: 0, node: leaf("z", { children: [leaf("y")] }) },
    ]);
    expect(() => applyPageOps(base, ops)).not.toThrow();
  });

  it("is deterministic: the same inputs give the same result", () => {
    const base = doc([leaf("a", { children: [leaf("b")] }), leaf("c")]);
    const ops: PageOp[] = [
      { t: "node.move", nodeId: "b", parentId: "c", index: 0 },
      { t: "node.type", nodeId: "c", type: "Text" },
    ];
    expect(applyPageOps(base, ops)).toStrictEqual(applyPageOps(base, ops));
  });

  it("keeps the document canonical and id-unique after 20 000 random ops", () => {
    const rng = createRng(777);
    let current = doc([leaf("p1"), leaf("p2", { children: [leaf("p3")] })]);
    for (let i = 0; i < 20_000; i += 1) {
      const next = applyPageOp(current, randomPageOp(rng));
      const violation = checkCanonicalPageDoc(next);
      if (violation) throw new Error(`op ${i}: ${violation}`);
      current = rng.chance(0.02) ? doc([leaf("p1")]) : next;
    }
  });
});

describe("lookup helpers", () => {
  const tree = doc([
    leaf("a", {
      children: [leaf("b")],
      props: { leftSection: leaf("s", { children: [leaf("t")] }) },
    }),
  ]);

  it("findNode searches children and slot values", () => {
    expect(findNode(tree, "t")?.id).toBe("t");
    expect(findNode(tree, "s")?.id).toBe("s");
    expect(findNode(tree, "nope")).toBeNull();
  });

  it("findParent reports the parent, index and slot key", () => {
    expect(findParent(tree, "a")).toStrictEqual({ parentId: null, index: 0 });
    expect(findParent(tree, "b")).toStrictEqual({ parentId: "a", index: 0 });
    expect(findParent(tree, "s")).toStrictEqual({ parentId: "a", index: 0, slot: "leftSection" });
    expect(findParent(tree, "nope")).toBeNull();
  });

  it("collectIds lists every id including slot-held ones", () => {
    expect(collectIds(tree.nodes)).toEqual(["a", "s", "t", "b"]);
  });
});
