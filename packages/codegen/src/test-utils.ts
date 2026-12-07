import { parseSync } from "oxc-parser";
import type { PageNode } from "@mantinebuilder/shared/schemas";

/** Source extensions the syntax check understands. Everything else is skipped. */
const PARSED_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];

export function isParsedFile(path: string): boolean {
  return PARSED_EXTENSIONS.some((extension) => path.endsWith(extension));
}

/** Parse errors reported by oxc-parser for a generated file (empty when the syntax is valid). */
export function syntaxErrors(path: string, code: string): string[] {
  const sourceType = path.endsWith(".cjs") ? "script" : "module";
  const result = parseSync(path, code, { sourceType });
  return result.errors.map((error) => error.message);
}

let nodeCounter = 0;

/** Test helper: builds a PageNode with a deterministic UUID-shaped id. */
export function node(
  type: string,
  props?: Record<string, unknown>,
  children?: PageNode[],
  meta?: PageNode["meta"],
): PageNode {
  nodeCounter += 1;
  const id = `00000000-0000-4000-8000-${String(nodeCounter).padStart(12, "0")}`;
  const built: PageNode = { id, type };
  if (props !== undefined) built.props = props;
  if (children !== undefined) built.children = children;
  if (meta !== undefined) built.meta = meta;
  return built;
}

/**
 * Deep copy of a node tree whose ids (including ids of nodes inside slot props) are replaced
 * by a fixed sequence. Used for snapshots: templates generate random ids on every import.
 */
export function withStableIds(nodes: readonly PageNode[]): PageNode[] {
  let counter = 0;
  const visit = (current: PageNode): PageNode => {
    counter += 1;
    const copy: PageNode = {
      ...current,
      id: `00000000-0000-4000-9000-${String(counter).padStart(12, "0")}`,
    };
    if (current.props !== undefined) {
      const props: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(current.props)) {
        props[key] = visitValue(value);
      }
      copy.props = props;
    }
    if (current.children !== undefined) copy.children = current.children.map(visit);
    return copy;
  };
  const visitValue = (value: unknown): unknown => {
    if (typeof value === "object" && value !== null && typeof (value as PageNode).id === "string") {
      return visit(value as PageNode);
    }
    return value === undefined ? undefined : (JSON.parse(JSON.stringify(value)) as unknown);
  };
  return nodes.map(visit);
}
