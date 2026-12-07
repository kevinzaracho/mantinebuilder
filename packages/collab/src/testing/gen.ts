import type { PageDoc, PageNode, PageOp, ThemeDoc, ThemeOp } from "../types";
import { getOwn, isNodeValue, isPlainObject, setOwn, canonicalJson } from "../canonical";
import type { Rng } from "./rng";

/*
 * Random document and op generators for property tests. Test-only. Every generated document is
 * canonical (no empty objects, no undefined) and has unique ids.
 */

export const NODE_TYPES = ["Box", "Text", "Button", "Badge", "Group", "Stack", "Card"];
export const PLAIN_KEYS = [
  "color",
  "size",
  "p",
  "fw",
  "label",
  "variant",
  "ff",
  "disabled",
  "__proto__",
  "constructor",
  "style",
];
export const SLOT_KEYS = ["leftSection", "rightSection", "icon", "bullet", "chevron", "label"];
const META_KEYS = ["locked", "internal", "label", "_hidden"];

export function randomPlainValue(rng: Rng, depth = 0): unknown {
  switch (rng.int(depth >= 2 ? 5 : 8)) {
    case 0:
      return rng.pick(["", "a", "Hello world", "ünïcode", "emoji 😀", "x".repeat(rng.int(12))]);
    case 1:
      return rng.pick([0, 1, -3, 2.5, 1e6, 42]);
    case 2:
      return rng.chance(0.5);
    case 3:
      return null;
    case 4:
      return rng.pick(["sm", "md", "lg"]);
    case 5: {
      const items: unknown[] = [];
      for (let i = rng.int(4); i > 0; i -= 1) items.push(randomPlainValue(rng, depth + 1));
      return items;
    }
    default: {
      const obj: Record<string, unknown> = {};
      for (let i = rng.int(3); i > 0; i -= 1)
        setOwn(obj, rng.pick(PLAIN_KEYS), randomPlainValue(rng, depth + 1));
      return obj;
    }
  }
}

export interface Draft {
  id: string;
  type: string;
  plain: Record<string, unknown>;
  meta: Record<string, unknown>;
  slots: Map<string, string>;
  children: string[];
}

export interface Forest {
  drafts: Map<string, Draft>;
  roots: string[];
  settings: PageDoc["settings"];
}

export function toForest(doc: PageDoc): Forest {
  const drafts = new Map<string, Draft>();
  const visit = (node: PageNode): string => {
    const draft: Draft = {
      id: node.id,
      type: node.type,
      plain: {},
      meta: {},
      slots: new Map(),
      children: [],
    };
    if (isPlainObject(node.props)) {
      for (const key of Object.keys(node.props)) {
        const value = getOwn(node.props, key);
        if (isNodeValue(value)) draft.slots.set(key, visit(value));
        else setOwn(draft.plain, key, canonicalJson(value));
      }
    }
    for (const child of node.children ?? []) draft.children.push(visit(child));
    if (isPlainObject(node.meta)) {
      for (const key of Object.keys(node.meta))
        setOwn(draft.meta, key, canonicalJson(getOwn(node.meta, key)));
    }
    drafts.set(node.id, draft);
    return node.id;
  };
  const roots = doc.nodes.map((node) => visit(node));
  return {
    drafts,
    roots,
    settings: doc.settings === undefined ? undefined : canonicalJson(doc.settings),
  };
}

export function fromForest(forest: Forest): PageDoc {
  const build = (id: string): PageNode => {
    const draft = forest.drafts.get(id);
    if (!draft) throw new Error(`generator: missing draft ${id}`);
    const props: Record<string, unknown> = {};
    for (const key of Object.keys(draft.plain)) setOwn(props, key, draft.plain[key]);
    for (const [key, childId] of draft.slots) setOwn(props, key, build(childId));
    const node: PageNode = { id: draft.id, type: draft.type };
    if (Object.keys(props).length > 0) node.props = props;
    const children = draft.children.map((childId) => build(childId));
    if (children.length > 0) node.children = children;
    if (Object.keys(draft.meta).length > 0) node.meta = draft.meta as PageNode["meta"];
    return node;
  };
  const doc: PageDoc = { nodes: forest.roots.map((id) => build(id)) };
  if (forest.settings !== undefined) doc.settings = forest.settings;
  return doc;
}

function detach(forest: Forest, id: string): void {
  const rootIndex = forest.roots.indexOf(id);
  if (rootIndex >= 0) {
    forest.roots.splice(rootIndex, 1);
    return;
  }
  for (const draft of forest.drafts.values()) {
    const childIndex = draft.children.indexOf(id);
    if (childIndex >= 0) {
      draft.children.splice(childIndex, 1);
      return;
    }
    for (const [key, value] of draft.slots) {
      if (value === id) {
        draft.slots.delete(key);
        return;
      }
    }
  }
}

function attachChild(forest: Forest, parentId: string | null, index: number, id: string): void {
  if (parentId === null) {
    forest.roots.splice(Math.min(index, forest.roots.length), 0, id);
    return;
  }
  const parent = forest.drafts.get(parentId);
  if (!parent) throw new Error(`generator: missing parent ${parentId}`);
  parent.children.splice(Math.min(index, parent.children.length), 0, id);
}

function descendantsOf(forest: Forest, id: string): Set<string> {
  const found = new Set<string>([id]);
  const stack = [id];
  while (stack.length > 0) {
    const draft = forest.drafts.get(stack.pop() ?? "");
    if (!draft) continue;
    for (const child of [...draft.children, ...draft.slots.values()]) {
      if (!found.has(child)) {
        found.add(child);
        stack.push(child);
      }
    }
  }
  return found;
}

/** Attaches `id` as a slot value when the key is free, otherwise as a child. */
function attachRandom(rng: Rng, forest: Forest, id: string, parentId: string | null): void {
  const parent = parentId === null ? undefined : forest.drafts.get(parentId);
  if (parent && rng.chance(0.35)) {
    const key = rng.pick(SLOT_KEYS);
    if (!parent.slots.has(key)) {
      parent.slots.set(key, id);
      return;
    }
  }
  const length = parent ? parent.children.length : forest.roots.length;
  attachChild(forest, parentId, rng.int(length + 1), id);
}

function randomDraft(rng: Rng, id: string): Draft {
  const plain: Record<string, unknown> = {};
  for (let i = rng.int(4); i > 0; i -= 1)
    setOwn(plain, rng.pick(PLAIN_KEYS), randomPlainValue(rng));
  const meta: Record<string, unknown> = {};
  if (rng.chance(0.2)) setOwn(meta, rng.pick(META_KEYS), rng.chance(0.5) ? true : "tag");
  return { id, type: rng.pick(NODE_TYPES), plain, meta, slots: new Map(), children: [] };
}

function addLeaf(rng: Rng, forest: Forest): string {
  const id = rng.uuid();
  forest.drafts.set(id, randomDraft(rng, id));
  const ids = [...forest.drafts.keys()].filter((candidate) => candidate !== id);
  const parentId = ids.length === 0 || rng.chance(0.3) ? null : rng.pick(ids);
  attachRandom(rng, forest, id, parentId);
  return id;
}

function removeSubtree(forest: Forest, id: string): void {
  const doomed = descendantsOf(forest, id);
  detach(forest, id);
  for (const doomedId of doomed) forest.drafts.delete(doomedId);
}

/** Applies `steps` random structural and content edits to a forest. */
export function tweakForest(rng: Rng, forest: Forest, steps: number): void {
  for (let step = 0; step < steps; step += 1) {
    const ids = [...forest.drafts.keys()];
    const action = rng.int(9);
    if (action === 0 || ids.length === 0) {
      addLeaf(rng, forest);
      continue;
    }
    const id = rng.pick(ids);
    const draft = forest.drafts.get(id);
    if (!draft) continue;
    switch (action) {
      case 1: {
        const key = rng.pick(PLAIN_KEYS);
        if (Object.hasOwn(draft.plain, key) && rng.chance(0.5)) delete draft.plain[key];
        else setOwn(draft.plain, key, randomPlainValue(rng));
        break;
      }
      case 2:
        draft.type = rng.pick(NODE_TYPES);
        break;
      case 3: {
        const key = rng.pick(META_KEYS);
        if (Object.hasOwn(draft.meta, key) && rng.chance(0.5)) delete draft.meta[key];
        else setOwn(draft.meta, key, rng.chance(0.5));
        break;
      }
      case 4:
        removeSubtree(forest, id);
        break;
      case 5: {
        // Reparent: anywhere outside the node's own subtree (or the root list).
        const forbidden = descendantsOf(forest, id);
        const targets = ids.filter((candidate) => !forbidden.has(candidate));
        const parentId = targets.length === 0 || rng.chance(0.2) ? null : rng.pick(targets);
        detach(forest, id);
        attachRandom(rng, forest, id, parentId);
        break;
      }
      case 6:
        if (draft.children.length >= 2) {
          const i = rng.int(draft.children.length);
          const j = rng.int(draft.children.length);
          const tmp = draft.children[i] as string;
          draft.children[i] = draft.children[j] as string;
          draft.children[j] = tmp;
        }
        break;
      case 7: {
        // Slot <-> child conversion.
        const slotEntries = [...draft.slots.entries()];
        const slotEntry = slotEntries.length > 0 ? rng.pick(slotEntries) : undefined;
        if (slotEntry) {
          draft.slots.delete(slotEntry[0]);
          attachChild(forest, id, rng.int(draft.children.length + 1), slotEntry[1]);
        } else if (draft.children.length > 0) {
          const child = rng.pick(draft.children);
          draft.children.splice(draft.children.indexOf(child), 1);
          const key = rng.pick(SLOT_KEYS);
          if (!draft.slots.has(key)) draft.slots.set(key, child);
          else draft.children.push(child);
        }
        break;
      }
      default:
        break;
    }
  }
}

/** Fully random canonical page doc. Used for independent (disjoint) before/after pairs too. */
export function randomPageDoc(rng: Rng, maxNodes = 10): PageDoc {
  const forest: Forest = { drafts: new Map(), roots: [], settings: undefined };
  for (let i = rng.int(maxNodes + 1); i > 0; i -= 1) addLeaf(rng, forest);
  if (rng.chance(0.3)) {
    forest.settings = rng.chance(0.5)
      ? { canvas: { backgroundColor: rng.pick(["#fff", "var(--mantine-color-body)", "#101010"]) } }
      : { canvas: {} };
  }
  return fromForest(forest);
}

/** A canonical page doc derived from `before` by random edits and/or a full reshuffle. */
export function mutatePageDoc(rng: Rng, before: PageDoc): PageDoc {
  const forest = toForest(before);
  if (rng.chance(0.1)) {
    // Full reshuffle: every node gets a new random place (exercises moves across the whole tree).
    const ids = rng.shuffle([...forest.drafts.keys()]);
    forest.roots = [];
    for (const draft of forest.drafts.values()) {
      draft.children = [];
      draft.slots = new Map();
    }
    const placed: string[] = [];
    for (const id of ids) {
      const parentId = placed.length === 0 || rng.chance(0.25) ? null : rng.pick(placed);
      attachRandom(rng, forest, id, parentId);
      placed.push(id);
    }
  }
  tweakForest(rng, forest, rng.int(7));
  if (rng.chance(0.15)) {
    forest.settings = rng.chance(0.5)
      ? undefined
      : { canvas: { backgroundColor: rng.pick(["#abc", "#123456"]) } };
  }
  return fromForest(forest);
}

// ---------------------------------------------------------------------------
// Themes
// ---------------------------------------------------------------------------

const THEME_KEYS = [
  "colors",
  "fontFamily",
  "spacing",
  "radius",
  "shadows",
  "primaryColor",
  "breakpoints",
  "__proto__",
  "fontSizes",
];

function randomThemeValue(rng: Rng, depth: number): unknown {
  switch (rng.int(depth >= 3 ? 4 : 7)) {
    case 0:
      return rng.pick(["#fff", "Inter, sans-serif", "", "8px"]);
    case 1:
      return rng.pick([0, 1, 1.5, -2]);
    case 2:
      return rng.chance(0.5);
    case 3:
      return null;
    case 4:
      return Array.from({ length: rng.int(4) }, () => rng.pick(["#000", "#111", "#222"]));
    default: {
      const obj: Record<string, unknown> = {};
      for (let i = rng.int(4); i > 0; i -= 1)
        setOwn(obj, rng.pick(THEME_KEYS), randomThemeValue(rng, depth + 1));
      return obj;
    }
  }
}

export function randomThemeDoc(rng: Rng): ThemeDoc {
  const json: Record<string, unknown> = {};
  for (let i = rng.int(5); i > 0; i -= 1)
    setOwn(json, rng.pick(THEME_KEYS), randomThemeValue(rng, 0));
  return { json };
}

function collectObjectPaths(
  value: unknown,
  prefix: (string | number)[],
  out: (string | number)[][],
): void {
  if (!isPlainObject(value)) return;
  out.push(prefix);
  for (const key of Object.keys(value)) collectObjectPaths(value[key], [...prefix, key], out);
}

/** A theme doc derived from `before` by random set/delete/replace edits. */
export function mutateThemeDoc(rng: Rng, before: ThemeDoc): ThemeDoc {
  const json = canonicalJson(before.json);
  for (let step = rng.int(5); step > 0; step -= 1) {
    const paths: (string | number)[][] = [];
    collectObjectPaths(json, [], paths);
    const base = rng.pick(paths);
    const depth = rng.int(3);
    let target: Record<string, unknown> = json;
    for (let i = 0; i < base.length; i += 1) {
      const next = getOwn(target, String(base[i]));
      if (!isPlainObject(next)) break;
      target = next;
    }
    const key = rng.pick(THEME_KEYS.concat(["extra"]));
    if (Object.hasOwn(target, key) && rng.chance(0.4)) {
      delete target[key];
    } else {
      setOwn(target, key, depth === 0 ? randomThemeValue(rng, 3) : randomThemeValue(rng, 0));
    }
  }
  return { json: canonicalJson(json) };
}

// ---------------------------------------------------------------------------
// Arbitrary ops (for totality/fuzz tests)
// ---------------------------------------------------------------------------

function randomNodePayload(rng: Rng, depth = 0): PageNode {
  const node: PageNode = {
    id: rng.pick(["p1", "p2", "p3", "p4", "p5"]),
    type: rng.pick(NODE_TYPES),
  };
  if (rng.chance(0.4))
    node.props = {
      [rng.pick(SLOT_KEYS)]:
        depth < 2 && rng.chance(0.5) ? randomNodePayload(rng, depth + 1) : randomPlainValue(rng),
    };
  if (rng.chance(0.3) && depth < 2) node.children = [randomNodePayload(rng, depth + 1)];
  return node;
}

/** Random page op over a small id pool. Often invalid on purpose. */
export function randomPageOp(rng: Rng): PageOp {
  const ids = ["p1", "p2", "p3", "p4", "p5", "missing"];
  const id = (): string => rng.pick(ids);
  const parent = (): string | null => (rng.chance(0.3) ? null : id());
  const index = (): number =>
    rng.pick([0, 1, 2, -1, 99, 1.5, Number.NaN, Number.POSITIVE_INFINITY]);
  const entries = (): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (let i = rng.int(3); i > 0; i -= 1) {
      const key = rng.pick(SLOT_KEYS.concat(PLAIN_KEYS));
      setOwn(out, key, rng.chance(0.4) ? randomNodePayload(rng) : randomPlainValue(rng));
    }
    return out;
  };
  switch (rng.int(8)) {
    case 0:
      return { t: "node.insert", parentId: parent(), index: index(), node: randomNodePayload(rng) };
    case 1:
      return { t: "node.remove", nodeId: id() };
    case 2:
      return { t: "node.move", nodeId: id(), parentId: parent(), index: index() };
    case 3: {
      const unset = rng.chance(0.4) ? [rng.pick(SLOT_KEYS)] : undefined;
      return unset === undefined
        ? { t: "node.props", nodeId: id(), set: entries() }
        : { t: "node.props", nodeId: id(), set: entries(), unset };
    }
    case 4:
      return {
        t: "node.meta",
        nodeId: id(),
        set: { locked: rng.chance(0.5) },
        unset: rng.chance(0.3) ? ["label"] : [],
      };
    case 5:
      return { t: "node.type", nodeId: id(), type: rng.pick(NODE_TYPES) };
    case 6:
      return { t: "page.settings", settings: rng.chance(0.5) ? undefined : { canvas: {} } };
    default:
      return {
        t: "page.replace",
        nodes: Array.from({ length: rng.int(3) }, () => randomNodePayload(rng)),
      };
  }
}

export function randomThemeOp(rng: Rng): ThemeOp {
  if (rng.chance(0.1)) return { t: "theme.replace", json: randomThemeDoc(rng).json };
  const path: (string | number)[] = Array.from({ length: rng.int(4) }, () =>
    rng.chance(0.2) ? rng.int(3) : rng.pick(THEME_KEYS),
  );
  return rng.chance(0.3)
    ? { t: "theme.set", path }
    : { t: "theme.set", path, value: randomThemeValue(rng, 0) };
}
