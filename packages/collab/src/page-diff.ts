import type { PageDoc, PageNode, PageOp } from "./types";
import {
  getOwn,
  isNodeValue,
  isPlainObject,
  jsonEqual,
  normalizePageDoc,
  setOwn,
} from "./canonical";
import { FULL_INSERT_NODE_LIMIT } from "./limits";
import { applyPageOp, collectIds, walkPageNodes, type NodeLocation } from "./page-ops";

/*
 * diffPageDoc(before, after) returns ops that turn `before` into canonical(after) when applied
 * with applyPageOps. Ops are computed against a simulated working copy that is advanced with
 * applyPageOp, so the emitted sequence matches the applier by construction. Every emitted op has
 * an effect (the working copy changes), and a final comparison checks the result. If that
 * comparison ever fails, the diff falls back to a single page.replace, which is still exact.
 *
 * Algorithm:
 *  1. Remove every node that is absent from `after`. Wanted descendants are first moved to the
 *     root list so that removing their ancestor does not destroy them.
 *  2. Walk `after` in pre-order. For each child list, fix positions left to right: move a node
 *     that already exists, or insert a new one (whole subtree when small and fresh, otherwise a
 *     shell that is filled by the walk). For each visited node, fix its type, props, meta and
 *     slots. A slot value that exists elsewhere is moved in as its current subtree (remove plus
 *     props set), so nothing is lost.
 *  3. Settings.
 *
 * Invariant (why this is exact): once a node has been placed at its target location it never
 * moves again. Its target ancestors are placed before it, so its path from the root is final.
 */

export interface PageDiffOptions {
  /** Subtrees up to this many nodes are inserted in one op. Tests lower it to exercise shells. */
  fullInsertNodeLimit?: number;
}

export interface PageDiffResult {
  ops: PageOp[];
  /** True only if the incremental algorithm failed its self-check and page.replace was used. */
  fellBack: boolean;
}

class InvariantViolation extends Error {}

type Entry = { node: PageNode; location: NodeLocation };

class Working {
  doc: PageDoc;
  readonly ops: PageOp[] = [];
  readonly fullInsertNodeLimit: number;
  private index: Map<string, Entry> | null = null;

  constructor(doc: PageDoc, fullInsertNodeLimit: number) {
    this.doc = doc;
    this.fullInsertNodeLimit = fullInsertNodeLimit;
  }

  find(id: string): Entry | undefined {
    if (this.index === null) {
      const index = new Map<string, Entry>();
      walkPageNodes(this.doc.nodes, (node, location) => {
        index.set(node.id, { node, location });
      });
      this.index = index;
    }
    return this.index.get(id);
  }

  has(id: string): boolean {
    return this.find(id) !== undefined;
  }

  node(id: string): PageNode {
    const entry = this.find(id);
    if (!entry) throw new InvariantViolation(`node ${id} is not in the working copy`);
    return entry.node;
  }

  get rootLength(): number {
    return this.doc.nodes.length;
  }

  apply(op: PageOp): void {
    const next = applyPageOp(this.doc, op);
    if (next === this.doc) throw new InvariantViolation(`op had no effect: ${op.t}`);
    this.doc = next;
    this.index = null;
    this.ops.push(op);
  }
}

function isAt(location: NodeLocation, parentId: string | null, index: number): boolean {
  if (parentId === null) return location.kind === "root" && location.index === index;
  return location.kind === "child" && location.parentId === parentId && location.index === index;
}

/** Inserts a whole subtree in one op only if it is small and none of its ids exist yet. */
function fitsFullInsert(w: Working, node: PageNode): boolean {
  const ids = collectIds([node]);
  return ids.length <= w.fullInsertNodeLimit && ids.every((id) => !w.has(id));
}

/** The node itself with only its plain props and its meta. Slots and children come later. */
function shellOf(node: PageNode): PageNode {
  const shell: PageNode = { id: node.id, type: node.type };
  const props: Record<string, unknown> = {};
  if (isPlainObject(node.props)) {
    for (const key of Object.keys(node.props)) {
      const value = getOwn(node.props, key);
      if (!isNodeValue(value)) setOwn(props, key, value);
    }
  }
  if (Object.keys(props).length > 0) shell.props = props;
  if (node.meta !== undefined) shell.meta = node.meta;
  return shell;
}

/** Wanted nodes (ids in `wanted`) hanging below `node`, topmost only. */
function wantedDescendants(node: PageNode, wanted: ReadonlySet<string>): string[] {
  const found: string[] = [];
  const visit = (current: PageNode): void => {
    const below: PageNode[] = [];
    if (isPlainObject(current.props)) {
      for (const key of Object.keys(current.props)) {
        const value = getOwn(current.props, key);
        if (isNodeValue(value)) below.push(value);
      }
    }
    for (const child of current.children ?? []) below.push(child);
    for (const child of below) {
      if (wanted.has(child.id)) found.push(child.id);
      else visit(child);
    }
  };
  visit(node);
  return found;
}

function buildPropsOp(nodeId: string, set: Record<string, unknown>, unset: string[]): PageOp {
  const hasSet = Object.keys(set).length > 0;
  const hasUnset = unset.length > 0;
  if (hasSet && hasUnset) return { t: "node.props", nodeId, set, unset };
  if (hasSet) return { t: "node.props", nodeId, set };
  return { t: "node.props", nodeId, unset };
}

function buildMetaOp(nodeId: string, set: Record<string, unknown>, unset: string[]): PageOp {
  const hasSet = Object.keys(set).length > 0;
  const hasUnset = unset.length > 0;
  if (hasSet && hasUnset) return { t: "node.meta", nodeId, set, unset };
  if (hasSet) return { t: "node.meta", nodeId, set };
  return { t: "node.meta", nodeId, unset };
}

function reconcileProps(w: Working, target: PageNode): void {
  const node = w.node(target.id);
  const want = isPlainObject(target.props) ? target.props : {};
  const have = isPlainObject(node.props) ? node.props : {};
  const set: Record<string, unknown> = {};
  const unset: string[] = [];
  for (const key of Object.keys(want)) {
    const value = getOwn(want, key);
    if (isNodeValue(value)) continue; // slots are handled by reconcileSlots
    if (!Object.hasOwn(have, key) || !jsonEqual(getOwn(have, key), value)) setOwn(set, key, value);
  }
  for (const key of Object.keys(have)) {
    if (isNodeValue(getOwn(have, key))) continue;
    if (!Object.hasOwn(want, key)) unset.push(key);
  }
  if (Object.keys(set).length > 0 || unset.length > 0) {
    w.apply(buildPropsOp(target.id, set, unset));
  }
}

function reconcileMeta(w: Working, target: PageNode): void {
  const node = w.node(target.id);
  const want = isPlainObject(target.meta) ? target.meta : {};
  const have = isPlainObject(node.meta) ? node.meta : {};
  const set: Record<string, unknown> = {};
  const unset: string[] = [];
  for (const key of Object.keys(want)) {
    const value = getOwn(want, key);
    if (!Object.hasOwn(have, key) || !jsonEqual(getOwn(have, key), value)) setOwn(set, key, value);
  }
  for (const key of Object.keys(have)) {
    if (!Object.hasOwn(want, key)) unset.push(key);
  }
  if (Object.keys(set).length > 0 || unset.length > 0) {
    w.apply(buildMetaOp(target.id, set, unset));
  }
}

/**
 * Moves slot-held nodes that must leave their slot out of the way. A slot value that is kept
 * (same id, same slot) stays. Anything else is parked on the root list, where it can later be
 * moved non-destructively. Its subtree stays intact.
 */
function parkDisplacedSlotNodes(w: Working, target: PageNode): void {
  const keys = Object.keys(w.node(target.id).props ?? {});
  for (const key of keys) {
    const current = getOwn(w.node(target.id).props ?? {}, key);
    if (!isNodeValue(current)) continue;
    const want = getOwn(target.props ?? {}, key);
    if (isNodeValue(want) && want.id === current.id) continue;
    w.apply({ t: "node.move", nodeId: current.id, parentId: null, index: w.rootLength });
  }
}

function reconcileSlots(w: Working, target: PageNode): void {
  const wantProps = target.props ?? {};
  for (const key of Object.keys(wantProps)) {
    const want = getOwn(wantProps, key);
    if (!isNodeValue(want)) continue;
    const current = getOwn(w.node(target.id).props ?? {}, key);
    if (isNodeValue(current) && current.id === want.id) {
      visitPlaced(w, want);
      continue;
    }
    // Here the slot holds nothing or a plain value. Node values were parked above.
    const elsewhere = w.find(want.id);
    if (elsewhere) {
      // Move the whole current subtree into the slot. Remove first so ids stay unique.
      const subtree = elsewhere.node;
      w.apply({ t: "node.remove", nodeId: want.id });
      w.apply({ t: "node.props", nodeId: target.id, set: { [key]: subtree } });
      visitPlaced(w, want);
    } else if (fitsFullInsert(w, want)) {
      w.apply({ t: "node.props", nodeId: target.id, set: { [key]: want } });
    } else {
      w.apply({ t: "node.props", nodeId: target.id, set: { [key]: shellOf(want) } });
      visitPlaced(w, want);
    }
  }
}

/**
 * Makes the child list of `parentId` (null = root) equal to `targets`, then reconciles each
 * target. Positions left of `index` are final, so later moves never disturb them.
 */
function placeChildren(w: Working, parentId: string | null, targets: readonly PageNode[]): void {
  targets.forEach((target, index) => {
    const entry = w.find(target.id);
    if (entry) {
      if (!isAt(entry.location, parentId, index)) {
        w.apply({ t: "node.move", nodeId: target.id, parentId, index });
      }
      visitPlaced(w, target);
      return;
    }
    if (fitsFullInsert(w, target)) {
      w.apply({ t: "node.insert", parentId, index, node: target });
      return;
    }
    w.apply({ t: "node.insert", parentId, index, node: shellOf(target) });
    visitPlaced(w, target);
  });
}

/**
 * Reconciles a node that is already at its target location (type, children, slots, props, meta).
 * Children come first: a slot node that is also a target child then moves straight to its place
 * (node.move works from a slot), and no park op is needed for it.
 */
function visitPlaced(w: Working, target: PageNode): void {
  if (w.node(target.id).type !== target.type) {
    w.apply({ t: "node.type", nodeId: target.id, type: target.type });
  }
  placeChildren(w, target.id, target.children ?? []);
  parkDisplacedSlotNodes(w, target);
  reconcileProps(w, target);
  reconcileMeta(w, target);
  reconcileSlots(w, target);
}

function reconcileNodes(w: Working, target: PageDoc): void {
  const wanted = new Set(collectIds(target.nodes));
  // Step 1: remove what the target does not contain. Keep wanted descendants alive first.
  for (const id of collectIds(w.doc.nodes)) {
    if (wanted.has(id)) continue;
    const entry = w.find(id);
    if (!entry) continue;
    for (const kept of wantedDescendants(entry.node, wanted)) {
      w.apply({ t: "node.move", nodeId: kept, parentId: null, index: w.rootLength });
    }
    w.apply({ t: "node.remove", nodeId: id });
  }
  // Step 2: place and reconcile the target forest.
  placeChildren(w, null, target.nodes);
}

function fallbackOps(source: PageDoc, target: PageDoc): PageOp[] {
  const ops: PageOp[] = [{ t: "page.replace", nodes: target.nodes }];
  if (!jsonEqual(source.settings, target.settings)) {
    ops.push({ t: "page.settings", settings: target.settings });
  }
  return ops;
}

/**
 * Ops such that applyPageOps(before, ops) equals normalizePageDoc(after). `before` must be
 * canonical. Empty when the docs match. Also reports whether the self-check fell back.
 */
export function diffPageDocDetailed(
  before: PageDoc,
  after: PageDoc,
  options: PageDiffOptions = {},
): PageDiffResult {
  const limit = options.fullInsertNodeLimit ?? FULL_INSERT_NODE_LIMIT;
  const source = normalizePageDoc(before);
  const target = normalizePageDoc(after);
  try {
    const w = new Working(source, limit);
    reconcileNodes(w, target);
    if (!jsonEqual(w.doc.settings, target.settings)) {
      w.apply({ t: "page.settings", settings: target.settings });
    }
    if (!jsonEqual(w.doc.nodes, target.nodes) || !jsonEqual(w.doc.settings, target.settings)) {
      throw new InvariantViolation("working copy does not match the target");
    }
    return { ops: w.ops, fellBack: false };
  } catch (error) {
    if (!(error instanceof InvariantViolation)) throw error;
    return { ops: fallbackOps(source, target), fellBack: true };
  }
}

export function diffPageDoc(before: PageDoc, after: PageDoc): PageOp[] {
  return diffPageDocDetailed(before, after).ops;
}
