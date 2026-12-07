/**
 * Leaf-level diff between two theme objects. Used by the "Changes" view to list what differs from
 * Mantine's default theme. Pure: no React, no store.
 */

export type ThemeDiffKind = "changed" | "added" | "removed";

export interface ThemeDiffEntry {
  /** Full path to the leaf, for example ["colors", "blue", "6"]. */
  path: string[];
  /** Top-level theme key, used to group entries by section. */
  topKey: string;
  from: unknown;
  to: unknown;
  kind: ThemeDiffKind;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => isEqual(item, b[index]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((key) => isEqual(a[key], b[key]));
  }
  return false;
}

function childrenOf(value: unknown): Array<[string, unknown]> | null {
  if (Array.isArray(value))
    return value.map((item, index): [string, unknown] => [String(index), item]);
  if (isPlainObject(value)) return Object.entries(value);
  return null;
}

function walk(base: unknown, current: unknown, path: string[], out: ThemeDiffEntry[]): void {
  if (isEqual(base, current)) return;

  const baseChildren = childrenOf(base);
  const currentChildren = childrenOf(current);

  // A container on either side (or both) is walked key by key, so every changed or added leaf
  // gets its own row. A container that is missing on one side counts as empty.
  const sameShape =
    base === undefined ||
    current === undefined ||
    (baseChildren !== null &&
      currentChildren !== null &&
      Array.isArray(base) === Array.isArray(current));
  if ((baseChildren || currentChildren) && sameShape) {
    const keys = new Set([
      ...(baseChildren ?? []).map(([key]) => key),
      ...(currentChildren ?? []).map(([key]) => key),
    ]);
    const baseMap = new Map(baseChildren ?? []);
    const currentMap = new Map(currentChildren ?? []);
    for (const key of keys) {
      walk(baseMap.get(key), currentMap.get(key), [...path, key], out);
    }
    return;
  }

  const kind: ThemeDiffKind =
    base === undefined ? "added" : current === undefined ? "removed" : "changed";
  out.push({
    path,
    topKey: path[0] ?? "",
    from: base,
    to: current,
    kind,
  });
}

/**
 * Lists every leaf that differs between `base` and `current`. Arrays are compared index by index,
 * so one edited shade shows up as one row.
 */
export function diffThemes(base: unknown, current: unknown): ThemeDiffEntry[] {
  const out: ThemeDiffEntry[] = [];
  walk(base ?? {}, current ?? {}, [], out);
  return out;
}

/** Dot-separated label for display, for example "colors.blue.6". */
export function formatDiffPath(path: readonly string[]): string {
  return path.join(".");
}
