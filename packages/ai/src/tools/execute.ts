import { z } from "zod";
import { MantineThemeOverrideSchema } from "@mantinebuilder/shared/schemas";
import {
  applyThemeOps,
  collectIds,
  findNode,
  findParent,
  isNodeValue,
  type AnyOp,
  type PageDoc,
  type PageNode,
  type PageOp,
  type PageSettings,
  type ThemeDoc,
  type ThemeOp,
} from "@mantinebuilder/collab";
import type { Catalog } from "../catalog";
import { compileNodes, compileProps, type NodeSpec } from "../nodes";
import { generateColorScale, isHexColor } from "../color";
import { findToolDefinition } from "./schemas";

/**
 * Executors: pure functions from the current document and a validated tool input to the ops that
 * apply the change, plus a short `result` for the model. Nothing is applied here. The caller
 * (createToolRunner) applies the ops through the editor, so they go through the same path as a
 * person's edits: realtime sync and undo just work.
 */

export interface ToolEnvironment {
  catalog: Catalog;
  /** Generates node ids. Injected so tests are deterministic. */
  createId: () => string;
}

export interface ToolState {
  page: PageDoc;
  theme: ThemeDoc;
}

export type ToolOutcome =
  | { ok: true; ops: AnyOp[]; result: unknown; selectNodeIds?: string[] }
  | { ok: false; error: string };

type Executor = (input: never, state: ToolState, env: ToolEnvironment) => ToolOutcome;

const OUTLINE_NODE_BUDGET = 300;
const TEXT_LIMIT = 120;
const PROP_VALUE_LIMIT = 60;
const DOC_DESCRIPTION_LIMIT = 100;

function ok(ops: AnyOp[], result: unknown, selectNodeIds?: string[]): ToolOutcome {
  return selectNodeIds ? { ok: true, ops, result, selectNodeIds } : { ok: true, ops, result };
}

function fail(error: string): ToolOutcome {
  return { ok: false, error };
}

/** Runs one tool: finds the definition, validates the input, then runs the executor. */
export function runTool(
  name: string,
  rawInput: unknown,
  state: ToolState,
  env: ToolEnvironment,
): ToolOutcome {
  const definition = findToolDefinition(name);
  if (!definition) {
    return fail(`Unknown tool "${name}".`);
  }
  const parsed = definition.input.safeParse(rawInput);
  if (!parsed.success) {
    return fail(`Invalid input for ${name}: ${formatIssues(parsed.error)}`);
  }
  const executor = EXECUTORS[name];
  if (!executor) {
    return fail(`Tool "${name}" has no executor.`);
  }
  return executor(parsed.data as never, state, env);
}

export function formatIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => {
      const where = issue.path.length > 0 ? issue.path.join(".") : "input";
      return `${where}: ${issue.message}`;
    })
    .join("; ");
}

// ─── Page: reading ───────────────────────────────────────────────

interface OutlineNode {
  id: string;
  type: string;
  text?: string;
  props?: Record<string, string | number | boolean>;
  slots?: Record<string, OutlineNode | { id: string; type: string }>;
  children?: OutlineNode[];
  truncated?: true;
}

interface OutlineBudget {
  remaining: number;
}

function outlineNode(node: PageNode, budget: OutlineBudget): OutlineNode {
  budget.remaining -= 1;
  const out: OutlineNode = { id: node.id, type: node.type };
  const props: Record<string, string | number | boolean> = {};
  const slots: Record<string, OutlineNode | { id: string; type: string }> = {};
  for (const [key, value] of Object.entries(node.props ?? {})) {
    if (isNodeValue(value)) {
      slots[key] =
        budget.remaining > 0 ? outlineNode(value, budget) : { id: value.id, type: value.type };
    } else if (key === "children" && typeof value === "string") {
      out.text = truncate(value, TEXT_LIMIT);
    } else if (typeof value === "string") {
      props[key] = truncate(value, PROP_VALUE_LIMIT);
    } else if (typeof value === "number" || typeof value === "boolean") {
      props[key] = value;
    }
  }
  if (Object.keys(props).length > 0) out.props = props;
  if (Object.keys(slots).length > 0) out.slots = slots;
  if (node.children && node.children.length > 0) {
    if (budget.remaining > 0) {
      out.children = node.children.map((child) => outlineNode(child, budget));
    } else {
      out.truncated = true;
    }
  }
  return out;
}

function truncate(value: string, limit: number): string {
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
}

const executeGetPage: Executor = (input: { nodeId?: string }, state) => {
  const doc = state.page;
  let roots: readonly PageNode[] = doc.nodes;
  if (input.nodeId !== undefined) {
    const node = findNode(doc, input.nodeId);
    if (!node)
      return fail(
        `No node with id ${input.nodeId}. Call get_page without nodeId to list the page.`,
      );
    roots = [node];
  }
  const budget: OutlineBudget = { remaining: OUTLINE_NODE_BUDGET };
  const outline = roots.map((node) => outlineNode(node, budget));
  return ok([], {
    nodeCount: collectIds(doc.nodes).length,
    nodes: outline,
    truncated: budget.remaining <= 0,
  });
};

const executeGetComponentDocs: Executor = (input: { components: string[] }, _state, env) => {
  const docs: unknown[] = [];
  const unknown: string[] = [];
  for (const type of input.components) {
    const found = env.catalog.docs(type);
    if (!found) {
      unknown.push(type);
      continue;
    }
    docs.push({
      ...found,
      props: found.props.map((prop) => {
        const short = { ...prop };
        if (short.description !== undefined)
          short.description = truncate(short.description, DOC_DESCRIPTION_LIMIT);
        return short;
      }),
    });
  }
  return ok([], { components: docs, unknownTypes: unknown });
};

const executeSearchIcons: Executor = (input: { query: string; limit?: number }, _state, env) => {
  const icons = env.catalog.searchIcons(input.query, input.limit ?? 20);
  return ok(
    [],
    env.catalog.icons ? { icons } : { icons, note: "No icon list is configured for this editor." },
  );
};

const executeSelectNodes: Executor = (input: { nodeIds: string[] }, state) => {
  const found: string[] = [];
  const missing: string[] = [];
  for (const id of input.nodeIds) {
    if (findNode(state.page, id)) found.push(id);
    else missing.push(id);
  }
  return ok([], { selected: found, missing }, found);
};

// ─── Page: editing ───────────────────────────────────────────────

const executeInsertNodes: Executor = (
  input: { parentId: string | null; index?: number; nodes: NodeSpec[] },
  state,
  env,
) => {
  const doc = state.page;
  if (input.parentId !== null && !findNode(doc, input.parentId)) {
    return fail(`Parent ${input.parentId} does not exist. Call get_page to find container ids.`);
  }
  const compiled = compileNodes(input.nodes, { catalog: env.catalog, createId: env.createId });
  if (compiled.errors.length > 0) {
    return fail(`Nothing was inserted. ${compiled.errors.slice(0, 8).join("; ")}`);
  }
  const siblings = childCount(doc, input.parentId);
  const start = clamp(input.index ?? siblings, 0, siblings);
  const ops: PageOp[] = compiled.nodes.map((node, offset) => ({
    t: "node.insert",
    parentId: input.parentId,
    index: start + offset,
    node,
  }));
  return ok(ops, {
    ids: compiled.nodes.map((node) => node.id),
    refs: compiled.refs,
  });
};

const executeUpdateNode: Executor = (
  input: { nodeId: string; props?: Record<string, unknown>; unsetProps?: string[]; text?: string },
  state,
  env,
) => {
  const node = findNode(state.page, input.nodeId);
  if (!node) return fail(`No node with id ${input.nodeId}. Call get_page to find ids.`);

  const errors: string[] = [];
  const set: Record<string, unknown> = {};
  if (input.props !== undefined) {
    const compiled = compileProps(
      node.type,
      input.props,
      { catalog: env.catalog, createId: env.createId },
      "props",
    );
    errors.push(...compiled.errors);
    Object.assign(set, compiled.props);
  }
  if (input.text !== undefined) {
    const textProp = env.catalog.findProp(node.type, "children");
    if (!textProp || (textProp.type !== "children" && textProp.type !== "string")) {
      errors.push(`${node.type} has no text prop. Use props instead.`);
    } else {
      set.children = input.text;
    }
  }
  const unset = [...new Set(input.unsetProps ?? [])];
  for (const name of unset) {
    if (name in set) errors.push(`prop "${name}" is both set and unset`);
  }
  if (errors.length > 0) {
    return fail(`Nothing was changed. ${errors.slice(0, 8).join("; ")}`);
  }
  if (Object.keys(set).length === 0 && unset.length === 0) {
    return ok([], { id: node.id, changed: false });
  }
  const op: PageOp = { t: "node.props", nodeId: node.id };
  if (Object.keys(set).length > 0) op.set = set;
  if (unset.length > 0) op.unset = unset;
  return ok([op], { id: node.id, changed: true, setProps: Object.keys(set), unsetProps: unset });
};

const executeRemoveNodes: Executor = (input: { nodeIds: string[] }, state) => {
  const ids = [...new Set(input.nodeIds)];
  const missing = ids.filter((id) => !findNode(state.page, id));
  if (missing.length > 0) {
    return fail(
      `Nothing was removed. No node with id ${missing.join(", ")}. Call get_page to check ids.`,
    );
  }
  const ops: PageOp[] = ids.map((nodeId) => ({ t: "node.remove", nodeId }));
  return ok(ops, { removed: ids });
};

const executeMoveNode: Executor = (
  input: { nodeId: string; parentId: string | null; index: number },
  state,
) => {
  const node = findNode(state.page, input.nodeId);
  if (!node) return fail(`No node with id ${input.nodeId}. Call get_page to find ids.`);
  if (input.parentId !== null) {
    if (!findNode(state.page, input.parentId)) {
      return fail(`Parent ${input.parentId} does not exist. Call get_page to find container ids.`);
    }
    if (collectIds([node]).includes(input.parentId)) {
      return fail("Nothing was moved. A node cannot move into itself or into its own children.");
    }
  }
  return ok([{ t: "node.move", nodeId: node.id, parentId: input.parentId, index: input.index }], {
    id: node.id,
    parentId: input.parentId,
    index: input.index,
  });
};

const executeReplaceNode: Executor = (input: { nodeId: string; node: NodeSpec }, state, env) => {
  const found = findParent(state.page, input.nodeId);
  if (!found) return fail(`No node with id ${input.nodeId}. Call get_page to find ids.`);
  const compiled = compileNodes([input.node], { catalog: env.catalog, createId: env.createId });
  if (compiled.errors.length > 0) {
    return fail(`Nothing was replaced. ${compiled.errors.slice(0, 8).join("; ")}`);
  }
  const replacement = compiled.nodes[0];
  if (!replacement) return fail("Nothing was replaced. The node is empty.");

  if (found.slot !== undefined) {
    if (found.parentId === null) return fail("Nothing was replaced. The slot has no owner node.");
    const op: PageOp = {
      t: "node.props",
      nodeId: found.parentId,
      set: { [found.slot]: replacement },
    };
    return ok([op], { id: replacement.id, replaced: input.nodeId });
  }
  // Insert the new node right after the old one, then remove the old one: the new node ends up at the old index.
  const ops: PageOp[] = [
    { t: "node.insert", parentId: found.parentId, index: found.index + 1, node: replacement },
    { t: "node.remove", nodeId: input.nodeId },
  ];
  return ok(ops, { id: replacement.id, replaced: input.nodeId });
};

const executeSetPageSettings: Executor = (input: { backgroundColor?: string | null }, state) => {
  const canvas: { backgroundColor?: string } = { ...state.page.settings?.canvas };
  if (input.backgroundColor === null) {
    delete canvas.backgroundColor;
  } else if (input.backgroundColor !== undefined) {
    canvas.backgroundColor = input.backgroundColor;
  }
  const settings: PageSettings = Object.keys(canvas).length > 0 ? { canvas } : undefined;
  return ok([{ t: "page.settings", settings }], { canvas: settings?.canvas ?? null });
};

function childCount(doc: PageDoc, parentId: string | null): number {
  if (parentId === null) return doc.nodes.length;
  return findNode(doc, parentId)?.children?.length ?? 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// ─── Theme ───────────────────────────────────────────────────────

/** Null when the theme passes the Mantine theme schema, otherwise a short description of the problems. */
function themeProblems(theme: ThemeDoc): string | null {
  const parsed = MantineThemeOverrideSchema.safeParse(theme.json);
  if (parsed.success) return null;
  return parsed.error.issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join(".") || "theme"}: ${issue.message}`)
    .join("; ");
}

/**
 * A change is refused only when it makes a valid theme invalid. A theme that was already invalid
 * (from an older project) can still be edited.
 */
function checkThemeChange(before: ThemeDoc, after: ThemeDoc): string | null {
  const problems = themeProblems(after);
  if (problems === null || themeProblems(before) !== null) return null;
  return `the change would make the theme invalid (${problems})`;
}

const executeGetTheme: Executor = (_input: unknown, state) => ok([], { theme: state.theme.json });

const executeUpdateTheme: Executor = (
  input: { set?: { path: string[]; value: unknown }[]; unset?: string[][] },
  state,
) => {
  const ops: ThemeOp[] = [];
  for (const entry of input.set ?? []) {
    if (entry.value === null) {
      return fail(
        `Nothing was changed. ${entry.path.join(".")} cannot be null. Use unset to remove it.`,
      );
    }
    ops.push({ t: "theme.set", path: entry.path, value: entry.value });
  }
  for (const path of input.unset ?? []) {
    ops.push({ t: "theme.set", path, value: undefined });
  }
  const next = applyThemeOps(state.theme, ops);
  const problem = checkThemeChange(state.theme, next);
  if (problem) return fail(`Nothing was changed: ${problem}.`);
  return ok(ops, {
    applied: ops.length,
    paths: ops.map((op) => (op.t === "theme.set" ? op.path.join(".") : "")),
  });
};

const executeGenerateColorScale: Executor = (input: { name: string; baseColor: string }, state) => {
  if (!isHexColor(input.baseColor)) {
    return fail(
      `Nothing was created. baseColor must be a hex color such as #3b5bdb, not "${input.baseColor}".`,
    );
  }
  const scale = generateColorScale(input.baseColor);
  if (!scale) return fail("Nothing was created. The base color could not be parsed.");
  const ops: ThemeOp[] = [{ t: "theme.set", path: ["colors", input.name], value: scale }];
  const problem = checkThemeChange(state.theme, applyThemeOps(state.theme, ops));
  if (problem) return fail(`Nothing was created: ${problem}.`);
  return ok(ops, { name: input.name, scale });
};

const executeListFonts: Executor = (input: { query?: string; limit?: number }, _state, env) => {
  const fonts = env.catalog.searchFonts(input.query ?? "", input.limit ?? 20);
  return ok(
    [],
    env.catalog.fonts.length > 0
      ? { fonts }
      : { fonts, note: "No font list is configured for this editor." },
  );
};

const EXECUTORS: Record<string, Executor> = {
  get_page: executeGetPage,
  get_component_docs: executeGetComponentDocs,
  search_icons: executeSearchIcons,
  select_nodes: executeSelectNodes,
  insert_nodes: executeInsertNodes,
  update_node: executeUpdateNode,
  remove_nodes: executeRemoveNodes,
  move_node: executeMoveNode,
  replace_node: executeReplaceNode,
  set_page_settings: executeSetPageSettings,
  get_theme: executeGetTheme,
  update_theme: executeUpdateTheme,
  generate_color_scale: executeGenerateColorScale,
  list_fonts: executeListFonts,
};
