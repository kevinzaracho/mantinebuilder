import type { NodeSpec } from "./nodes";
import { normalizeParentId } from "./tools/schemas";

/** A value a top-level key of a streaming object can hold once it is complete. */
export type ScalarValue = string | number | boolean | null;

/** What an `insert_nodes` input says so far. A key that has not finished streaming is undefined. */
export interface PartialInsert {
  /** The container id, or null for the page root. Undefined until the value has streamed. */
  parentId: string | null | undefined;
  /** The insert position. Undefined when the input has not given one (the caller appends). */
  index: number | undefined;
  nodes: NodeSpec[];
}

/** What a `replace_node` input says so far. */
export interface PartialReplace {
  nodeId: string | undefined;
  node: NodeSpec | undefined;
}

/**
 * Tolerant reader for the input of a streaming `insert_nodes` or `replace_node` call. While the
 * model writes the input, the partial text is not valid JSON. This returns the nodes that are
 * complete so far, so the editor can preview them as they arrive. A node that is still being
 * written is left out until its closing brace has streamed.
 */
export function parsePartialNodes(partialJson: string): NodeSpec[] {
  const whole = tryParse(partialJson);
  if (whole !== undefined) {
    return nodesFromValue(whole);
  }
  const arrayMatch = /"nodes"\s*:\s*\[/.exec(partialJson);
  if (arrayMatch) {
    return completeElements(partialJson, arrayMatch.index + arrayMatch[0].length).filter(
      isNodeSpec,
    );
  }
  const objectMatch = /"node"\s*:\s*\{/.exec(partialJson);
  if (objectMatch) {
    const braceIndex = objectMatch.index + objectMatch[0].length - 1;
    const end = matchingClose(partialJson, braceIndex);
    if (end !== -1) {
      const value = tryParse(partialJson.slice(braceIndex, end + 1));
      return isNodeSpec(value) ? [value] : [];
    }
  }
  return [];
}

/**
 * The `insert_nodes` input so far: where the nodes go (`parentId`, `index`) and the complete nodes.
 * The model writes `parentId` before the nodes, so the ghost preview can place them while they
 * stream. `parentId` spellings for the page root are read as null, as the executor reads them.
 */
export function parsePartialInsert(partialJson: string): PartialInsert {
  const scalars = topLevelScalars(partialJson);
  return {
    parentId: readParentId(scalars["parentId"]),
    index: readIndex(scalars["index"]),
    nodes: parsePartialNodes(partialJson),
  };
}

/** The `replace_node` input so far: the node to replace and the new node, once it is complete. */
export function parsePartialReplace(partialJson: string): PartialReplace {
  const scalars = topLevelScalars(partialJson);
  const nodeId = scalars["nodeId"];
  const [node] = parsePartialNodes(partialJson);
  return {
    nodeId: typeof nodeId === "string" && nodeId.length > 0 ? nodeId : undefined,
    node,
  };
}

function readParentId(value: ScalarValue | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const normalized = normalizeParentId(value);
  return typeof normalized === "string" && normalized.length > 0 ? normalized : null;
}

function readIndex(value: ScalarValue | undefined): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

/**
 * The complete scalar values (strings, numbers, booleans, null) of the top-level keys of an object
 * that is still streaming. A key whose value is unfinished is left out, and so are nested values:
 * only the object's own keys count, never the keys inside a node.
 */
export function topLevelScalars(text: string): Record<string, ScalarValue> {
  const found: Record<string, ScalarValue> = {};
  let depth = 0;
  let index = 0;
  while (index < text.length) {
    const char = text.charAt(index);
    if (char === '"') {
      const end = stringEnd(text, index);
      if (end === -1) break;
      if (depth === 1) {
        const colon = skipSpaces(text, end + 1);
        const key = tryParse(text.slice(index, end + 1));
        if (text.charAt(colon) === ":" && typeof key === "string") {
          const valueStart = skipSpaces(text, colon + 1);
          const scalar = readScalar(text, valueStart);
          if (scalar) {
            found[key] = scalar.value;
            index = scalar.end;
            continue;
          }
        }
      }
      index = end + 1;
      continue;
    }
    if (char === "{" || char === "[") depth += 1;
    else if (char === "}" || char === "]") depth -= 1;
    index += 1;
  }
  return found;
}

/** Index of the quote that closes the string opened at `open`, or -1 while it is unfinished. */
function stringEnd(text: string, open: number): number {
  let escaped = false;
  for (let i = open + 1; i < text.length; i += 1) {
    const char = text.charAt(i);
    if (escaped) escaped = false;
    else if (char === "\\") escaped = true;
    else if (char === '"') return i;
  }
  return -1;
}

function skipSpaces(text: string, from: number): number {
  let index = from;
  while (index < text.length && /\s/.test(text.charAt(index))) index += 1;
  return index;
}

/**
 * A complete scalar starting at `start`, with the index just after it. Null when the value is not
 * a scalar or has not finished: a number or word is only complete once a delimiter follows it.
 */
function readScalar(text: string, start: number): { value: ScalarValue; end: number } | null {
  const first = text.charAt(start);
  if (first === '"') {
    const end = stringEnd(text, start);
    if (end === -1) return null;
    const value = tryParse(text.slice(start, end + 1));
    return typeof value === "string" ? { value, end: end + 1 } : null;
  }
  if (first !== "-" && !/[0-9tfn]/.test(first)) return null;
  let end = start;
  while (end < text.length && !/[\s,}\]]/.test(text.charAt(end))) end += 1;
  if (end === text.length) return null;
  // JSON.parse gives null for the token `null`, and undefined when the token is not a scalar.
  const value = tryParse(text.slice(start, end));
  if (value === undefined || (typeof value === "object" && value !== null)) return null;
  return { value: value as ScalarValue, end };
}

function nodesFromValue(value: unknown): NodeSpec[] {
  if (typeof value !== "object" || value === null) {
    return [];
  }
  const record = value as Record<string, unknown>;
  if (Array.isArray(record["nodes"])) {
    return record["nodes"].filter(isNodeSpec);
  }
  if (isNodeSpec(record["node"])) {
    return [record["node"]];
  }
  return [];
}

/**
 * Reads the complete objects of the array that starts at `start` (just after its `[`). Stops at
 * the array's own `]`, or at the end of the text.
 */
function completeElements(text: string, start: number): unknown[] {
  const elements: unknown[] = [];
  let depth = 0;
  let elementStart = -1;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text.charAt(i);
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      if (depth === 0 && char === "{") elementStart = i;
      depth += 1;
    } else if (char === "}" || char === "]") {
      if (depth === 0) break;
      depth -= 1;
      if (depth === 0 && elementStart !== -1) {
        const value = tryParse(text.slice(elementStart, i + 1));
        if (value !== undefined) elements.push(value);
        elementStart = -1;
      }
    }
  }
  return elements;
}

/** Index of the brace that closes the object opened at `open`, or -1 when it is still open. */
function matchingClose(text: string, open: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = open; i < text.length; i += 1) {
    const char = text.charAt(i);
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{" || char === "[") depth += 1;
    else if (char === "}" || char === "]") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function tryParse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function isNodeSpec(value: unknown): value is NodeSpec {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { type?: unknown }).type === "string"
  );
}
