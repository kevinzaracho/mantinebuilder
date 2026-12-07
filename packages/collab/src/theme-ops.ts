import type { ThemeDoc, ThemeOp } from "./types";
import { canonicalJson, getOwn, isPlainObject, jsonEqual, setOwn } from "./canonical";

/*
 * Theme operations on the JSON theme object. Arrays are values: they are only ever set whole.
 * A path that runs through a non-object replaces that value with an object. Deleting a key that
 * does not exist is a no-op, and deleting never creates or prunes parents.
 */

function isPathSegment(segment: unknown): segment is string | number {
  return typeof segment === "string" || (typeof segment === "number" && Number.isFinite(segment));
}

function setAt(
  obj: Record<string, unknown>,
  path: readonly (string | number)[],
  index: number,
  value: unknown,
): Record<string, unknown> {
  const key = String(path[index]);
  const isLast = index === path.length - 1;
  if (isLast) {
    if (value === undefined) {
      if (!Object.hasOwn(obj, key)) return obj;
      const copy: Record<string, unknown> = { ...obj };
      delete copy[key];
      return copy;
    }
    const copy: Record<string, unknown> = { ...obj };
    setOwn(copy, key, canonicalJson(value));
    return copy;
  }
  const child = getOwn(obj, key);
  if (value === undefined && !isPlainObject(child)) return obj;
  const nextChild = setAt(isPlainObject(child) ? child : {}, path, index + 1, value);
  if (nextChild === child) return obj;
  const copy: Record<string, unknown> = { ...obj };
  setOwn(copy, key, nextChild);
  return copy;
}

/** Applies one theme op. Never throws on bad input, never mutates its arguments. */
export function applyThemeOp(doc: ThemeDoc, op: ThemeOp): ThemeDoc {
  if (typeof op !== "object" || op === null) return doc;
  switch (op.t) {
    case "theme.set": {
      const path: unknown = op.path;
      if (!Array.isArray(path) || path.length === 0 || !path.every(isPathSegment)) return doc;
      const json = setAt(doc.json, path, 0, op.value);
      return json === doc.json ? doc : { ...doc, json };
    }
    case "theme.replace":
      return isPlainObject(op.json) ? { ...doc, json: canonicalJson(op.json) } : doc;
    default:
      return doc;
  }
}

export function applyThemeOps(doc: ThemeDoc, ops: readonly ThemeOp[]): ThemeDoc {
  return ops.reduce((current, op) => applyThemeOp(current, op), doc);
}

function diffObject(
  path: (string | number)[],
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  ops: ThemeOp[],
): void {
  const keys = new Set<string>([...Object.keys(before), ...Object.keys(after)]);
  for (const key of keys) {
    const beforeValue = getOwn(before, key);
    const afterValue = getOwn(after, key);
    const childPath = [...path, key];
    if (afterValue === undefined) {
      if (beforeValue !== undefined) ops.push({ t: "theme.set", path: childPath });
      continue;
    }
    if (beforeValue === undefined) {
      ops.push({ t: "theme.set", path: childPath, value: canonicalJson(afterValue) });
      continue;
    }
    if (isPlainObject(beforeValue) && isPlainObject(afterValue)) {
      diffObject(childPath, beforeValue, afterValue, ops);
      continue;
    }
    if (!jsonEqual(beforeValue, afterValue)) {
      ops.push({ t: "theme.set", path: childPath, value: canonicalJson(afterValue) });
    }
  }
}

/**
 * Ops such that applyThemeOps(before, ops) deep-equals `after` (undefined keys count as absent).
 * Recurses into plain objects. Arrays and primitives are set whole.
 */
export function diffThemeDoc(before: ThemeDoc, after: ThemeDoc): ThemeOp[] {
  const ops: ThemeOp[] = [];
  diffObject([], before.json, after.json, ops);
  return ops;
}
