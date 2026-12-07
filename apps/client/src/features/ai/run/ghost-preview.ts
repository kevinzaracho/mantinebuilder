/**
 * The ghost preview of an AI run: while Claude streams an `insert_nodes` or `replace_node` input,
 * the complete nodes so far are drawn on the canvas where they will land. This is a reducer over
 * the run's tool events. It never touches the page document: the real ops are applied by the
 * runner when the tool input is final, and the preview ends with that tool's step.
 */

import {
  compileNodes,
  parsePartialInsert,
  parsePartialReplace,
  type Catalog,
} from "@mantinebuilder/ai";
import type { NodeSpec } from "@mantinebuilder/ai";
import type { CanvasGhost } from "@renderer/canvas-bridge";

export const INSERT_TOOL = "insert_nodes";
export const REPLACE_TOOL = "replace_node";

/** The preview of one tool call. `signature` tells an unchanged preview from a new one. */
export interface GhostPreview {
  toolId: string;
  ghost: CanvasGhost;
  signature: string;
}

export type GhostAction =
  | { type: "tool_partial"; toolId: string; name: string; partialJson: string }
  | { type: "tool_done"; toolId: string }
  | { type: "clear" };

export interface GhostOptions {
  catalog: Catalog;
}

/**
 * Returns the next preview. The same object comes back when nothing visible changed, so the
 * canvas is only sent a new ghost when there is one to show.
 */
export function reduceGhostPreview(
  state: GhostPreview | null,
  action: GhostAction,
  options: GhostOptions,
): GhostPreview | null {
  switch (action.type) {
    case "clear":
      return null;
    case "tool_done":
      return state?.toolId === action.toolId ? null : state;
    case "tool_partial": {
      if (action.name !== INSERT_TOOL && action.name !== REPLACE_TOOL) {
        return state?.toolId === action.toolId ? null : state;
      }
      const ghost = ghostFor(action.name, action.partialJson, options.catalog);
      if (!ghost) return null;
      const signature = JSON.stringify(ghost);
      if (state?.toolId === action.toolId && state.signature === signature) return state;
      return { toolId: action.toolId, ghost, signature };
    }
  }
}

/**
 * The ghost an input describes so far, or null when there is nothing to draw yet: no container
 * for an insert, no complete node, or a node the catalog does not know (the run reports those).
 */
export function ghostFor(name: string, partialJson: string, catalog: Catalog): CanvasGhost | null {
  if (name === INSERT_TOOL) {
    const parsed = parsePartialInsert(partialJson);
    if (parsed.parentId === undefined) return null;
    const nodes = compileValid(parsed.nodes, catalog);
    if (nodes.length === 0) return null;
    return { parentId: parsed.parentId, index: parsed.index ?? null, nodes, replacesId: null };
  }
  if (name === REPLACE_TOOL) {
    const parsed = parsePartialReplace(partialJson);
    if (parsed.nodeId === undefined || parsed.node === undefined) return null;
    const nodes = compileValid([parsed.node], catalog);
    if (nodes.length === 0) return null;
    return { parentId: null, index: null, nodes, replacesId: parsed.nodeId };
  }
  return null;
}

/**
 * Compiles each node on its own, so one bad node does not hide the good ones. Ids are counted
 * from zero for every call, so the ids of the nodes already shown stay the same while more stream.
 */
function compileValid(specs: NodeSpec[], catalog: Catalog): CanvasGhost["nodes"] {
  let count = 0;
  const createId = () => {
    count += 1;
    return `ghost-${count}`;
  };
  return specs.flatMap((spec) => {
    const compiled = compileNodes([spec], { catalog, createId });
    return compiled.errors.length === 0 ? compiled.nodes : [];
  });
}
