import type { PageDoc, PageNode } from "../types";
import { isNodeValue, isPlainObject } from "../canonical";
import { collectIds } from "../page-ops";

/** True when a JSON-like value holds no undefined (in objects or arrays) and no functions. */
function jsonClean(value: unknown): boolean {
  if (value === undefined || typeof value === "function" || typeof value === "symbol") return false;
  if (Array.isArray(value)) return value.every((item) => jsonClean(item));
  if (isPlainObject(value)) return Object.keys(value).every((key) => jsonClean(value[key]));
  return true;
}

function nodeViolation(node: PageNode, path: string): string | null {
  const allowed = new Set(["id", "type", "props", "children", "meta"]);
  for (const key of Object.keys(node)) {
    if (!allowed.has(key)) return `${path}: unexpected key ${key}`;
  }
  if (typeof node.id !== "string" || typeof node.type !== "string") return `${path}: bad id/type`;
  if (node.props !== undefined) {
    if (!isPlainObject(node.props) || Object.keys(node.props).length === 0) {
      return `${path}: props must be a non-empty object`;
    }
    for (const key of Object.keys(node.props)) {
      const value = node.props[key];
      if (isNodeValue(value)) {
        const found = nodeViolation(value, `${path}.props.${key}`);
        if (found) return found;
      } else if (!jsonClean(value)) {
        return `${path}.props.${key}: not JSON-clean`;
      }
    }
  }
  if (node.children !== undefined) {
    if (!Array.isArray(node.children) || node.children.length === 0) {
      return `${path}: children must be a non-empty array`;
    }
    for (const [index, child] of node.children.entries()) {
      const found = nodeViolation(child, `${path}.children[${index}]`);
      if (found) return found;
    }
  }
  if (node.meta !== undefined) {
    if (!isPlainObject(node.meta) || Object.keys(node.meta).length === 0 || !jsonClean(node.meta)) {
      return `${path}: meta must be a non-empty JSON object`;
    }
  }
  return null;
}

/** null when the page doc is canonical (see canonical.ts), otherwise a description. */
export function checkCanonicalPageDoc(doc: PageDoc): string | null {
  const ids = collectIds(doc.nodes);
  if (new Set(ids).size !== ids.length) return "duplicate node ids";
  for (const [index, node] of doc.nodes.entries()) {
    const found = nodeViolation(node, `nodes[${index}]`);
    if (found) return found;
  }
  if (doc.settings !== undefined && !jsonClean(doc.settings)) return "settings not JSON-clean";
  if ("settings" in doc && doc.settings === undefined) return "settings key present but undefined";
  return null;
}
