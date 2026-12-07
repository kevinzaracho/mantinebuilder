import type { PageDoc, PageNode } from "./types";

/*
 * Canonical form. A document is canonical when it has no undefined values, no empty
 * `props`, `children` or `meta` objects, and no keys beyond the PageNode fields. The diff
 * and the applier always produce canonical output, and the diff expects canonical input.
 *
 * Keys are always read and written as OWN properties (see getOwn/setOwn). That keeps keys such
 * as "__proto__" or "constructor" from reaching the prototype chain.
 */

export function getOwn(obj: object, key: string): unknown {
  return Object.hasOwn(obj, key) ? (obj as Record<string, unknown>)[key] : undefined;
}

export function setOwn(obj: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true });
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Own keys whose value is not undefined (undefined is treated as absent). */
export function definedKeys(obj: Record<string, unknown>): string[] {
  return Object.keys(obj).filter((key) => getOwn(obj, key) !== undefined);
}

/** A slot value or a child: a plain object with string `id` and string `type`. */
export function isNodeValue(value: unknown): value is PageNode {
  return (
    isPlainObject(value) &&
    typeof getOwn(value, "id") === "string" &&
    typeof getOwn(value, "type") === "string"
  );
}

/**
 * Structural equality for JSON-like values. Object keys whose value is undefined count as
 * absent, so `{a: undefined}` equals `{}`.
 */
export function jsonEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, index) => jsonEqual(item, b[index]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = definedKeys(a);
    if (keys.length !== definedKeys(b).length) return false;
    return keys.every((key) => jsonEqual(getOwn(a, key), getOwn(b, key)));
  }
  return false;
}

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item: unknown) => (item === undefined ? null : canonicalValue(item)));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const key of definedKeys(value)) setOwn(out, key, canonicalValue(getOwn(value, key)));
    return out;
  }
  return value;
}

/** Deep copy of a JSON-like value with undefined object keys removed (arrays: undefined → null). */
export function canonicalJson<T>(value: T): T {
  return canonicalValue(value) as T;
}

/** Deep canonical copy of a node. Never mutates its input. */
export function canonicalNode(node: PageNode): PageNode {
  const out: PageNode = { id: node.id, type: node.type };
  if (isPlainObject(node.props)) {
    const props: Record<string, unknown> = {};
    for (const key of definedKeys(node.props)) {
      const value = getOwn(node.props, key);
      setOwn(props, key, isNodeValue(value) ? canonicalNode(value) : canonicalValue(value));
    }
    if (Object.keys(props).length > 0) out.props = props;
  }
  if (Array.isArray(node.children) && node.children.length > 0) {
    out.children = node.children.map((child) => canonicalNode(child));
  }
  if (isPlainObject(node.meta)) {
    const meta: Record<string, unknown> = {};
    for (const key of definedKeys(node.meta))
      setOwn(meta, key, canonicalValue(getOwn(node.meta, key)));
    // PageNode.meta is typed with fixed keys, but at runtime it is an open record.
    if (Object.keys(meta).length > 0) out.meta = meta as PageNode["meta"];
  }
  return out;
}

export function normalizePageDoc(doc: PageDoc): PageDoc {
  const out: PageDoc = { nodes: doc.nodes.map((node) => canonicalNode(node)) };
  if (doc.settings !== undefined) out.settings = canonicalJson(doc.settings);
  return out;
}

/** Structural check used before applying untrusted payloads. Bounded recursion. */
export function isWellFormedNode(value: unknown): value is PageNode {
  return checkNode(value, 0);
}

function checkNode(value: unknown, depth: number): boolean {
  if (depth > 200 || !isPlainObject(value)) return false;
  if (typeof getOwn(value, "id") !== "string" || typeof getOwn(value, "type") !== "string") {
    return false;
  }
  const props = getOwn(value, "props");
  if (props !== undefined) {
    if (!isPlainObject(props)) return false;
    for (const key of Object.keys(props)) {
      const slot = getOwn(props, key);
      if (isNodeValue(slot) && !checkNode(slot, depth + 1)) return false;
    }
  }
  const children = getOwn(value, "children");
  if (children !== undefined) {
    if (!Array.isArray(children)) return false;
    for (const child of children) {
      if (!checkNode(child, depth + 1)) return false;
    }
  }
  const meta = getOwn(value, "meta");
  if (meta !== undefined && !isPlainObject(meta)) return false;
  return true;
}
