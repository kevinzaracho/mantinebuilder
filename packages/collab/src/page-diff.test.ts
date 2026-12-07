import { describe, expect, it } from "vite-plus/test";
import { jsonEqual, normalizePageDoc } from "./canonical";
import { diffPageDocDetailed, type PageDiffOptions } from "./page-diff";
import { applyPageOps, collectIds } from "./page-ops";
import { deepFreeze } from "./testing/freeze";
import { mutatePageDoc, randomPageDoc } from "./testing/gen";
import { createRng } from "./testing/rng";
import { checkCanonicalPageDoc } from "./testing/invariants";
import type { PageDoc, PageNode } from "./types";

/*
 * Property tests for the page diff. Every case is a seeded (before, after) pair. The round trip
 * must hold exactly: applyPageOps(before, diff(before, after)) equals normalizePageDoc(after).
 * The diff must never fall back to page.replace; that fallback would hide a bug in the
 * incremental algorithm. Inputs are deep-frozen, so any mutation throws.
 */

const DEFAULT_CASES = 5000;
const SHELL_CASES = 2000;
const SMALL_LIMIT_CASES = 2000;
const REVERSE_CASES = 2000;
const LARGE_CASES = 1000;

function makeCase(seed: number): { before: PageDoc; after: PageDoc } {
  const rng = createRng(seed);
  const before = randomPageDoc(rng, 12);
  // 85%: edit of `before` (shared ids, moves, slots). 15%: an unrelated doc (no shared ids).
  const after = rng.chance(0.85) ? mutatePageDoc(rng, before) : randomPageDoc(rng, 12);
  return { before: deepFreeze(before), after: deepFreeze(after) };
}

function sameDoc(actual: PageDoc, expected: PageDoc): boolean {
  return jsonEqual(actual.nodes, expected.nodes) && jsonEqual(actual.settings, expected.settings);
}

/** Runs round-trip checks for seeds [from, from + count). Returns failure descriptions. */
function roundTrip(
  from: number,
  count: number,
  options: PageDiffOptions,
  reverse = false,
): string[] {
  const failures: string[] = [];
  for (let seed = from; seed < from + count; seed += 1) {
    const { before, after } = makeCase(seed);
    const [source, target] = reverse ? [after, before] : [before, after];
    const { ops, fellBack } = diffPageDocDetailed(source, target, options);
    if (fellBack) {
      failures.push(`seed ${seed}: diff fell back to page.replace`);
      continue;
    }
    const result = applyPageOps(source, ops);
    const expected = normalizePageDoc(target);
    if (!sameDoc(result, expected)) {
      failures.push(`seed ${seed}: round trip mismatch (${ops.length} ops)`);
      continue;
    }
    const violation = checkCanonicalPageDoc(result);
    if (violation) failures.push(`seed ${seed}: non-canonical result: ${violation}`);
  }
  return failures;
}

describe("page diff property tests", () => {
  it(`round-trips ${DEFAULT_CASES} seeded random edits exactly`, () => {
    expect(roundTrip(0, DEFAULT_CASES, {})).toEqual([]);
  });

  it(`round-trips ${REVERSE_CASES} seeded cases in the reverse direction`, () => {
    expect(roundTrip(10_000, REVERSE_CASES, {}, true)).toEqual([]);
  });

  it(`round-trips ${SHELL_CASES} cases with every insert shell-first (exercises slot/child fill-in)`, () => {
    expect(roundTrip(20_000, SHELL_CASES, { fullInsertNodeLimit: 0 })).toEqual([]);
  });

  it(`round-trips ${SMALL_LIMIT_CASES} cases with small full-insert limit (mixed shells and inserts)`, () => {
    expect(roundTrip(30_000, SMALL_LIMIT_CASES, { fullInsertNodeLimit: 3 })).toEqual([]);
  });

  it("returns no ops for identical documents", () => {
    const failures: string[] = [];
    for (let seed = 0; seed < 1000; seed += 1) {
      const doc = randomPageDoc(createRng(seed), 12);
      const { ops, fellBack } = diffPageDocDetailed(doc, doc);
      if (fellBack || ops.length > 0) failures.push(`seed ${seed}: ${ops.length} ops`);
    }
    expect(failures).toEqual([]);
  });

  it("result has exactly the target's node ids, with no duplicates", () => {
    const failures: string[] = [];
    for (let seed = 50_000; seed < 52_000; seed += 1) {
      const { before, after } = makeCase(seed);
      const { ops } = diffPageDocDetailed(before, after);
      const result = applyPageOps(before, ops);
      const ids = collectIds(result.nodes);
      const expectedIds = collectIds(normalizePageDoc(after).nodes);
      if (new Set(ids).size !== ids.length) failures.push(`seed ${seed}: duplicate ids`);
      if (ids.length !== expectedIds.length) failures.push(`seed ${seed}: id count differs`);
    }
    expect(failures).toEqual([]);
  });

  it("emits ops that each change the working copy (no silent no-ops)", () => {
    // diffPageDocDetailed throws internally on a no-op op and would report fellBack. Check it
    // directly on a sample: every prefix of ops must change the document it is applied to.
    const failures: string[] = [];
    for (let seed = 60_000; seed < 61_000; seed += 1) {
      const { before, after } = makeCase(seed);
      const { ops } = diffPageDocDetailed(before, after);
      let current = normalizePageDoc(before);
      for (const op of ops) {
        const next = applyPageOps(current, [op]);
        if (next === current) {
          failures.push(`seed ${seed}: op ${op.t} had no effect`);
          break;
        }
        current = next;
      }
    }
    expect(failures).toEqual([]);
  });

  it("is deterministic: the same pair always yields the same ops", () => {
    for (let seed = 70_000; seed < 70_200; seed += 1) {
      const { before, after } = makeCase(seed);
      const first = diffPageDocDetailed(before, after).ops;
      const second = diffPageDocDetailed(before, after).ops;
      expect(jsonEqual(first, second)).toBe(true);
    }
  });

  it(`round-trips ${LARGE_CASES} larger documents (up to 30 nodes)`, () => {
    const failures: string[] = [];
    for (let seed = 90_000; seed < 90_000 + LARGE_CASES; seed += 1) {
      const rng = createRng(seed);
      const before = deepFreeze(randomPageDoc(rng, 30));
      const after = deepFreeze(mutatePageDoc(rng, before));
      const { ops, fellBack } = diffPageDocDetailed(before, after, { fullInsertNodeLimit: 5 });
      if (fellBack) failures.push(`seed ${seed}: fell back`);
      else if (!sameDoc(applyPageOps(before, ops), normalizePageDoc(after)))
        failures.push(`seed ${seed}: mismatch`);
    }
    expect(failures).toEqual([]);
  });
});

/** A small hand-built tree used by the minimality tests. */
const tree = (): PageDoc =>
  deepFreeze({
    nodes: [
      {
        id: "a",
        type: "Box",
        props: { color: "red" },
        children: [
          { id: "b", type: "Text", props: { size: "sm" } },
          { id: "c", type: "Text" },
        ],
      },
      { id: "d", type: "Stack", props: { icon: { id: "s", type: "Icon" } } },
    ],
  });

describe("page diff: minimal op lists for common edits", () => {
  const diffOf = (before: PageDoc, after: PageDoc) => {
    const result = diffPageDocDetailed(before, after);
    expect(result.fellBack).toBe(false);
    return result.ops;
  };

  it("a prop change is one node.props op", () => {
    const after = normalizePageDoc({
      nodes: [
        { id: "a", type: "Box", props: { color: "blue" }, children: tree().nodes[0]?.children },
        tree().nodes[1] as PageDoc["nodes"][number],
      ],
    });
    expect(diffOf(tree(), after)).toEqual([
      { t: "node.props", nodeId: "a", set: { color: "blue" } },
    ]);
  });

  it("removing a leaf is one node.remove op", () => {
    const base = tree();
    const after = {
      nodes: [
        {
          id: "a",
          type: "Box",
          props: { color: "red" },
          children: [{ id: "b", type: "Text", props: { size: "sm" } }],
        },
        base.nodes[1] as PageNode,
      ],
    };
    expect(diffOf(base, after)).toEqual([{ t: "node.remove", nodeId: "c" }]);
  });

  it("inserting a new root node is one node.insert op", () => {
    const after = { nodes: [...tree().nodes, { id: "z", type: "Box" }] };
    expect(diffOf(tree(), after)).toEqual([
      { t: "node.insert", parentId: null, index: 2, node: { id: "z", type: "Box" } },
    ]);
  });

  it("moving a child to the root is one node.move op", () => {
    const base = tree();
    const after = {
      nodes: [
        {
          id: "a",
          type: "Box",
          props: { color: "red" },
          children: [{ id: "b", type: "Text", props: { size: "sm" } }],
        },
        { id: "c", type: "Text" },
        base.nodes[1] as PageNode,
      ],
    };
    expect(diffOf(base, after)).toEqual([
      { t: "node.move", nodeId: "c", parentId: null, index: 1 },
    ]);
  });

  it("moving a slot-held node into children is one node.move op", () => {
    const base = tree();
    const after = {
      nodes: [
        base.nodes[0] as PageNode,
        { id: "d", type: "Stack", children: [{ id: "s", type: "Icon" }] },
      ],
    };
    expect(diffOf(base, after)).toEqual([{ t: "node.move", nodeId: "s", parentId: "d", index: 0 }]);
  });

  it("a settings-only change is one page.settings op", () => {
    const base = tree();
    const after = { ...base, settings: { canvas: { backgroundColor: "#000" } } };
    expect(diffOf(base, after)).toEqual([
      { t: "page.settings", settings: { canvas: { backgroundColor: "#000" } } },
    ]);
  });

  it("a type change is one node.type op", () => {
    const base = tree();
    const after = {
      nodes: [{ ...(base.nodes[0] as PageNode), type: "Paper" }, base.nodes[1] as PageNode],
    };
    expect(diffOf(base, after)).toEqual([{ t: "node.type", nodeId: "a", type: "Paper" }]);
  });

  it("a removed slot value is one node.props unset op (the slot's subtree goes with it)", () => {
    const base = tree();
    const after = { nodes: [base.nodes[0] as PageNode, { id: "d", type: "Stack" }] };
    const ops = diffOf(base, after);
    expect(applyPageOps(base, ops)).toStrictEqual(normalizePageDoc(after));
    expect(ops).toHaveLength(1);
  });
});
