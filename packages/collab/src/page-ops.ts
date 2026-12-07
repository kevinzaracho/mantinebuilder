import type { PageDoc, PageNode, PageOp } from "./types";
import {
  canonicalJson,
  canonicalNode,
  getOwn,
  isNodeValue,
  isPlainObject,
  isWellFormedNode,
  setOwn,
} from "./canonical";

/*
 * Page operations. applyPageOp is total and deterministic: it never throws on bad input and
 * never mutates its arguments. An op that cannot apply (missing target, duplicate id, move into
 * its own subtree, malformed payload) returns the SAME doc object.
 *
 * A node lives in exactly one place: a child list (children of a node or the root list) or a
 * slot (a prop whose value is a node, see isNodeValue). Lookups search children and slots.
 */

export type NodeLocation =
  | { kind: "root"; index: number }
  | { kind: "child"; parentId: string; index: number }
  | { kind: "slot"; ownerId: string; key: string };

export interface ParentRef {
  parentId: string | null;
  index: number;
  /** Set when the node is held by a slot prop of `parentId`. */
  slot?: string;
}

export type NodeVisitor = (node: PageNode, location: NodeLocation) => boolean | void;

function visitSubtree(node: PageNode, location: NodeLocation, visit: NodeVisitor): boolean {
  if (visit(node, location) === true) return true;
  if (isPlainObject(node.props)) {
    for (const key of Object.keys(node.props)) {
      const value = getOwn(node.props, key);
      if (
        isNodeValue(value) &&
        visitSubtree(value, { kind: "slot", ownerId: node.id, key }, visit)
      ) {
        return true;
      }
    }
  }
  if (Array.isArray(node.children)) {
    let index = 0;
    for (const child of node.children) {
      if (visitSubtree(child, { kind: "child", parentId: node.id, index }, visit)) return true;
      index += 1;
    }
  }
  return false;
}

/**
 * Pre-order walk: each node, then its slot-held nodes (in key order), then its children.
 * Stops as soon as the visitor returns true.
 */
export function walkPageNodes(nodes: readonly PageNode[], visit: NodeVisitor): void {
  nodes.some((node, index) => visitSubtree(node, { kind: "root", index }, visit));
}

export function locateNode(
  nodes: readonly PageNode[],
  id: string,
): { node: PageNode; location: NodeLocation } | null {
  let hit: { node: PageNode; location: NodeLocation } | null = null;
  walkPageNodes(nodes, (node, location) => {
    if (node.id !== id) return false;
    hit = { node, location };
    return true;
  });
  return hit;
}

export function findNode(doc: PageDoc, id: string): PageNode | null {
  return locateNode(doc.nodes, id)?.node ?? null;
}

export function findParent(doc: PageDoc, id: string): ParentRef | null {
  const hit = locateNode(doc.nodes, id);
  if (!hit) return null;
  const location = hit.location;
  if (location.kind === "root") return { parentId: null, index: location.index };
  if (location.kind === "child") return { parentId: location.parentId, index: location.index };
  return { parentId: location.ownerId, index: 0, slot: location.key };
}

/** Every node id in the forest, including slot-held nodes, in walk order. */
export function collectIds(nodes: readonly PageNode[]): string[] {
  const ids: string[] = [];
  walkPageNodes(nodes, (node) => {
    ids.push(node.id);
  });
  return ids;
}

// ---------------------------------------------------------------------------
// Immutable tree helpers. Each returns new objects along the changed path only.
// ---------------------------------------------------------------------------

function withProps(node: PageNode, props: Record<string, unknown>): PageNode {
  const { props: _previous, ...rest } = node;
  return Object.keys(props).length > 0 ? { ...rest, props } : rest;
}

function withChildren(node: PageNode, children: PageNode[]): PageNode {
  const { children: _previous, ...rest } = node;
  return children.length > 0 ? { ...rest, children } : rest;
}

function withMeta(node: PageNode, meta: Record<string, unknown>): PageNode {
  const { meta: _previous, ...rest } = node;
  // PageNode.meta is typed with fixed keys, but at runtime it is an open record.
  return Object.keys(meta).length > 0 ? { ...rest, meta: meta as PageNode["meta"] } : rest;
}

function removeFromList(
  list: readonly PageNode[],
  id: string,
): { list: PageNode[]; removed: PageNode } | null {
  const index = list.findIndex((node) => node.id === id);
  if (index >= 0) {
    const removed = list[index];
    if (removed === undefined) return null;
    return { list: [...list.slice(0, index), ...list.slice(index + 1)], removed };
  }
  for (let i = 0; i < list.length; i += 1) {
    const node = list[i];
    if (node === undefined) continue;
    const found = removeFromNode(node, id);
    if (found) {
      const copy = list.slice();
      copy[i] = found.node;
      return { list: copy, removed: found.removed };
    }
  }
  return null;
}

function removeFromNode(node: PageNode, id: string): { node: PageNode; removed: PageNode } | null {
  if (isPlainObject(node.props)) {
    for (const key of Object.keys(node.props)) {
      const value = getOwn(node.props, key);
      if (!isNodeValue(value)) continue;
      if (value.id === id) {
        const props: Record<string, unknown> = { ...node.props };
        delete props[key];
        return { node: withProps(node, props), removed: value };
      }
      const found = removeFromNode(value, id);
      if (found) {
        const props: Record<string, unknown> = { ...node.props };
        setOwn(props, key, found.node);
        return { node: withProps(node, props), removed: found.removed };
      }
    }
  }
  if (Array.isArray(node.children)) {
    const found = removeFromList(node.children, id);
    if (found) return { node: withChildren(node, found.list), removed: found.removed };
  }
  return null;
}

/** Applies `update` to the node with `id`, wherever it is. Null when the id is absent. */
function updateById(
  nodes: readonly PageNode[],
  id: string,
  update: (node: PageNode) => PageNode,
): PageNode[] | null {
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node === undefined) continue;
    const next = updateInNode(node, id, update);
    if (next) {
      const copy = nodes.slice();
      copy[i] = next;
      return copy;
    }
  }
  return null;
}

function updateInNode(
  node: PageNode,
  id: string,
  update: (node: PageNode) => PageNode,
): PageNode | null {
  if (node.id === id) return update(node);
  if (isPlainObject(node.props)) {
    for (const key of Object.keys(node.props)) {
      const value = getOwn(node.props, key);
      if (!isNodeValue(value)) continue;
      const next = updateInNode(value, id, update);
      if (next) {
        const props: Record<string, unknown> = { ...node.props };
        setOwn(props, key, next);
        return withProps(node, props);
      }
    }
  }
  if (Array.isArray(node.children)) {
    const next = updateById(node.children, id, update);
    if (next) return withChildren(node, next);
  }
  return null;
}

function clampIndex(index: unknown, length: number): number {
  if (typeof index !== "number" || Number.isNaN(index)) return length;
  return Math.min(Math.max(Math.trunc(index), 0), length);
}

function insertIntoList(list: readonly PageNode[], index: unknown, node: PageNode): PageNode[] {
  const at = clampIndex(index, list.length);
  return [...list.slice(0, at), node, ...list.slice(at)];
}

/** Inserts into the root list (parentId null) or into a node's children. Null if parent absent. */
function insertIntoTree(
  nodes: readonly PageNode[],
  parentId: string | null,
  index: unknown,
  node: PageNode,
): PageNode[] | null {
  if (parentId === null) return insertIntoList(nodes, index, node);
  return updateById(nodes, parentId, (parent) =>
    withChildren(parent, insertIntoList(parent.children ?? [], index, node)),
  );
}

function isParentRef(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

/** Ids must be unique and must not already exist in the document. */
function freshIds(ids: readonly string[], existing: ReadonlySet<string>): boolean {
  if (new Set(ids).size !== ids.length) return false;
  return ids.every((id) => !existing.has(id));
}

// ---------------------------------------------------------------------------
// Operation handlers
// ---------------------------------------------------------------------------

function insertOp(doc: PageDoc, parentId: unknown, index: unknown, node: unknown): PageDoc {
  if (!isParentRef(parentId) || !isWellFormedNode(node)) return doc;
  const payload = canonicalNode(node);
  const existing = new Set(collectIds(doc.nodes));
  if (!freshIds(collectIds([payload]), existing)) return doc;
  if (parentId !== null && !existing.has(parentId)) return doc;
  const nodes = insertIntoTree(doc.nodes, parentId, index, payload);
  return nodes ? { ...doc, nodes } : doc;
}

function removeOp(doc: PageDoc, nodeId: unknown): PageDoc {
  if (typeof nodeId !== "string") return doc;
  const found = removeFromList(doc.nodes, nodeId);
  return found ? { ...doc, nodes: found.list } : doc;
}

function moveOp(doc: PageDoc, nodeId: unknown, parentId: unknown, index: unknown): PageDoc {
  if (typeof nodeId !== "string" || !isParentRef(parentId)) return doc;
  const hit = locateNode(doc.nodes, nodeId);
  if (!hit) return doc;
  if (parentId !== null) {
    if (!locateNode(doc.nodes, parentId)) return doc;
    // Moving a node into itself or into one of its own descendants (children or slots).
    if (collectIds([hit.node]).includes(parentId)) return doc;
  }
  const detached = removeFromList(doc.nodes, nodeId);
  if (!detached) return doc;
  const nodes = insertIntoTree(detached.list, parentId, index, detached.removed);
  return nodes ? { ...doc, nodes } : doc;
}

function readEntries(value: unknown): Record<string, unknown> | null {
  if (value === undefined) return {};
  return isPlainObject(value) ? value : null;
}

function readKeys(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const keys = value.filter((key): key is string => typeof key === "string");
  return keys.length === value.length ? keys : null;
}

function propsOp(doc: PageDoc, nodeId: unknown, rawSet: unknown, rawUnset: unknown): PageDoc {
  if (typeof nodeId !== "string") return doc;
  const set = readEntries(rawSet);
  const unset = readKeys(rawUnset);
  if (!set || !unset) return doc;
  const hit = locateNode(doc.nodes, nodeId);
  if (!hit) return doc;

  // Keys that are removed or overwritten: their old node values (if any) leave the document.
  const removals = new Set<string>(unset);
  const writes: [string, unknown][] = [];
  for (const key of Object.keys(set)) {
    const value = getOwn(set, key);
    if (value === undefined) {
      removals.add(key);
      continue;
    }
    removals.add(key);
    if (isNodeValue(value)) {
      if (!isWellFormedNode(value)) return doc;
      writes.push([key, canonicalNode(value)]);
    } else {
      writes.push([key, canonicalJson(value)]);
    }
  }

  const existing = new Set(collectIds(doc.nodes));
  for (const key of removals) {
    const old = getOwn(hit.node.props ?? {}, key);
    if (isNodeValue(old)) for (const id of collectIds([old])) existing.delete(id);
  }
  const incomingIds: string[] = [];
  for (const [, value] of writes) {
    if (isNodeValue(value)) incomingIds.push(...collectIds([value]));
  }
  if (!freshIds(incomingIds, existing)) return doc;

  const nodes = updateById(doc.nodes, nodeId, (node) => {
    const props: Record<string, unknown> = { ...node.props };
    for (const key of removals) delete props[key];
    for (const [key, value] of writes) setOwn(props, key, value);
    return withProps(node, props);
  });
  return nodes ? { ...doc, nodes } : doc;
}

function metaOp(doc: PageDoc, nodeId: unknown, rawSet: unknown, rawUnset: unknown): PageDoc {
  if (typeof nodeId !== "string") return doc;
  const set = readEntries(rawSet);
  const unset = readKeys(rawUnset);
  if (!set || !unset) return doc;
  const nodes = updateById(doc.nodes, nodeId, (node) => {
    const meta: Record<string, unknown> = { ...node.meta };
    for (const key of unset) delete meta[key];
    for (const key of Object.keys(set)) {
      const value = getOwn(set, key);
      if (value === undefined) delete meta[key];
      else setOwn(meta, key, canonicalJson(value));
    }
    return withMeta(node, meta);
  });
  return nodes ? { ...doc, nodes } : doc;
}

function typeOp(doc: PageDoc, nodeId: unknown, type: unknown): PageDoc {
  if (typeof nodeId !== "string" || typeof type !== "string" || type.length === 0) return doc;
  const nodes = updateById(doc.nodes, nodeId, (node) => ({ ...node, type }));
  return nodes ? { ...doc, nodes } : doc;
}

function settingsOp(doc: PageDoc, settings: unknown): PageDoc {
  if (settings === undefined) {
    const { settings: _previous, ...rest } = doc;
    return rest;
  }
  return { ...doc, settings: canonicalJson(settings) as PageDoc["settings"] };
}

function replaceOp(doc: PageDoc, nodes: unknown): PageDoc {
  if (!Array.isArray(nodes) || !nodes.every((node) => isWellFormedNode(node))) return doc;
  const payload = nodes.map((node: PageNode) => canonicalNode(node));
  if (!freshIds(collectIds(payload), new Set())) return doc;
  return { ...doc, nodes: payload };
}

/**
 * Applies one page op. Total and deterministic: invalid ops return `doc` unchanged (same object).
 * Never mutates `doc` or `op`.
 */
export function applyPageOp(doc: PageDoc, op: PageOp): PageDoc {
  if (typeof op !== "object" || op === null) return doc;
  switch (op.t) {
    case "node.insert":
      return insertOp(doc, op.parentId, op.index, op.node);
    case "node.remove":
      return removeOp(doc, op.nodeId);
    case "node.move":
      return moveOp(doc, op.nodeId, op.parentId, op.index);
    case "node.props":
      return propsOp(doc, op.nodeId, op.set, op.unset);
    case "node.meta":
      return metaOp(doc, op.nodeId, op.set, op.unset);
    case "node.type":
      return typeOp(doc, op.nodeId, op.type);
    case "page.settings":
      return settingsOp(doc, op.settings);
    case "page.replace":
      return replaceOp(doc, op.nodes);
    default:
      return doc;
  }
}

/** Applies ops in order. Each step follows applyPageOp's rules. */
export function applyPageOps(doc: PageDoc, ops: readonly PageOp[]): PageDoc {
  return ops.reduce((current, op) => applyPageOp(current, op), doc);
}
