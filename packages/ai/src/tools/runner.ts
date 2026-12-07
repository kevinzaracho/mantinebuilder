import type { AnyOp } from "@mantinebuilder/collab";
import { runTool, type ToolEnvironment, type ToolState } from "./execute";
import { toolsForMode, type AgentMode } from "./schemas";

export interface ToolRunEnvironment extends ToolEnvironment {
  /** The current page and theme. Read fresh for every call, so earlier calls in a turn are visible. */
  getState(): ToolState;
  /** Applies ops through the editor's normal edit path (sync, undo and presence follow from it). */
  applyOps(ops: AnyOp[]): void;
  /** Selects and scrolls to nodes. Optional: UI only. */
  select?: ((nodeIds: string[]) => void) | undefined;
}

export interface ToolRunResult {
  /** JSON text for the tool_result block. */
  content: string;
  isError: boolean;
}

/**
 * Builds the function that runs one tool call for the agent loop. It refuses tools outside the
 * mode, validates and executes, applies the ops, and returns a JSON tool_result. Failures never
 * throw: they come back as `isError: true` with a message Claude can act on.
 */
export function createToolRunner(
  env: ToolRunEnvironment,
  mode: AgentMode,
): (name: string, input: unknown) => ToolRunResult {
  const allowed = new Set(toolsForMode(mode).map((tool) => tool.name));
  return (name, input) => {
    if (!allowed.has(name)) {
      return errorResult(`Tool "${name}" is not available in ${mode} mode.`);
    }
    const outcome = runTool(name, input, env.getState(), env);
    if (!outcome.ok) {
      return errorResult(outcome.error);
    }
    if (outcome.ops.length > 0) {
      env.applyOps(outcome.ops);
    }
    if (outcome.selectNodeIds && outcome.selectNodeIds.length > 0) {
      env.select?.(outcome.selectNodeIds);
    }
    return { content: JSON.stringify(outcome.result), isError: false };
  };
}

function errorResult(message: string): ToolRunResult {
  return { content: JSON.stringify({ error: message }), isError: true };
}
