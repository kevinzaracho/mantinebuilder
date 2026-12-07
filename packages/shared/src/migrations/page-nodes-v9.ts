/**
 * Mantine 9 page node migration.
 *
 * Saved page trees store Mantine props per node. Mantine 9 renamed or removed
 * some of them, so saved nodes are passed through this function at each load
 * boundary before they reach the editor or the renderer.
 *
 * The function is pure and idempotent: the input is never mutated, objects are
 * copied only when something under them changes, and an unchanged tree comes
 * back as the same array.
 */
import type { PageNode } from "../schemas/pages";

type Rename = readonly [from: string, to: string];

/** Props renamed in Mantine 9, keyed by component type. */
const RENAMED_PROPS = new Map<string, readonly Rename[]>([
  ["Grid", [["gutter", "gap"]]],
  ["Collapse", [["in", "expanded"]]],
  ["Spoiler", [["initialState", "defaultExpanded"]]],
  ["Text", [["color", "c"]]],
  ["Anchor", [["color", "c"]]],
]);

/**
 * Props removed in Mantine 9, keyed by component type. Grid `overflow` is not here: Mantine 9.7
 * still accepts it (it sets the root `overflow`), so dropping it would change saved pages.
 */
const REMOVED_PROPS = new Map<string, readonly string[]>([
  ["Popover", ["positionDependencies"]],
  ["Tooltip", ["positionDependencies"]],
]);

/** Shape shared by page nodes and slot values (a node stored inside a prop). */
type MigratableNode = {
  type: string;
  props?: Record<string, unknown> | undefined;
  children?: PageNode[] | undefined;
};

/** A slot value is a plain object with a string `type`, as the renderer detects them. */
function isNodeLike(value: unknown): value is MigratableNode {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { type?: unknown }).type === "string"
  );
}

function migrateProps(type: string, props: Record<string, unknown>): Record<string, unknown> {
  let next = props;
  const copyOnWrite = () => {
    if (next === props) next = { ...props };
  };

  // Slot props hold nodes of their own, so they are migrated like children.
  for (const key of Object.keys(props)) {
    const value = props[key];
    if (!isNodeLike(value)) continue;
    const migrated = migrateNode(value);
    if (migrated !== value) {
      copyOnWrite();
      next[key] = migrated;
    }
  }

  for (const [from, to] of RENAMED_PROPS.get(type) ?? []) {
    if (!Object.hasOwn(next, from)) continue;
    copyOnWrite();
    // When both names are present the new one wins, so the rename is idempotent.
    if (!Object.hasOwn(next, to)) next[to] = next[from];
    delete next[from];
  }

  for (const key of REMOVED_PROPS.get(type) ?? []) {
    if (!Object.hasOwn(next, key)) continue;
    copyOnWrite();
    delete next[key];
  }

  return next;
}

function migrateNode<T extends MigratableNode>(node: T): T {
  const props = node.props ? migrateProps(node.type, node.props) : node.props;
  const children = node.children ? migratePageNodesToV9(node.children) : node.children;
  if (props === node.props && children === node.children) return node;

  const next: MigratableNode = { ...node };
  if (props !== node.props) next.props = props;
  if (children !== node.children) next.children = children;
  return next as T;
}

/**
 * Migrates saved page nodes from Mantine 8 prop names to Mantine 9.
 *
 * - Grid: `gutter` becomes `gap`
 * - Collapse: `in` becomes `expanded`
 * - Spoiler: `initialState` becomes `defaultExpanded`
 * - Text and Anchor: `color` becomes `c`
 * - Popover and Tooltip: `positionDependencies` is dropped
 *
 * Children and slot props are migrated recursively.
 */
export function migratePageNodesToV9(nodes: readonly PageNode[]): PageNode[] {
  const migrated = nodes.map((node) => migrateNode(node));
  // Nothing changed: hand back the caller's array. It is only read, never written, so the
  // readonly input is safe to return under the mutable type.
  return migrated.some((node, index) => node !== nodes[index]) ? migrated : (nodes as PageNode[]);
}

/**
 * Migrates a saved `nodesJson` value in whatever shape it was stored: an array,
 * a single node (older saves), or nothing. The shape is kept as it was.
 */
export function migrateSavedNodesJson<T extends PageNode[] | PageNode | null | undefined>(
  nodesJson: T,
): T {
  if (Array.isArray(nodesJson)) return migratePageNodesToV9(nodesJson) as T;
  if (isNodeLike(nodesJson)) return migrateNode(nodesJson) as T;
  return nodesJson;
}
