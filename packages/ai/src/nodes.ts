import { z } from "zod";
import {
  MAX_NODE_DEPTH,
  MAX_NODES_PER_PAYLOAD,
  MAX_STRING_CHARS,
  type PageNode,
} from "@mantinebuilder/collab";
import type { Catalog, CatalogPropDefinition } from "./catalog";

/**
 * A node as Claude writes it. Ids are never written by the model: the compiler generates them,
 * so two calls can never collide. `ref` is an optional name the model uses to find the id of a
 * node it just created (the insert result maps refs to ids).
 */
export interface NodeSpec {
  type: string;
  props?: Record<string, unknown> | undefined;
  children?: NodeSpec[] | undefined;
  ref?: string | undefined;
}

const MAX_SPEC_CHILDREN = 200;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export const NodeSpecSchema: z.ZodType<NodeSpec> = z.lazy(() =>
  z.strictObject({
    type: z.string().min(1).max(80),
    props: z.record(z.string().min(1).max(80), z.unknown()).optional(),
    children: z.array(NodeSpecSchema).max(MAX_SPEC_CHILDREN).optional(),
    ref: z.string().min(1).max(80).optional(),
  }),
);

export interface CompileContext {
  catalog: Catalog;
  createId: () => string;
}

export interface CompileResult {
  nodes: PageNode[];
  /** ref name to generated id, for every node that had a ref. */
  refs: Record<string, string>;
  errors: string[];
}

/**
 * Compiles node specs into canonical PageNodes: generates ids, nests slot props, drops empty
 * `props`/`children`, and checks every type and prop against the catalog. Problems are collected
 * as readable messages; the caller applies nothing when `errors` is not empty.
 */
export function compileNodes(specs: readonly NodeSpec[], ctx: CompileContext): CompileResult {
  const state = { count: 0, errors: [] as string[], refs: {} as Record<string, string> };
  const nodes = specs.map((spec, index) => compileNode(spec, ctx, state, `nodes[${index}]`, 1));
  if (state.count > MAX_NODES_PER_PAYLOAD) {
    state.errors.push(`too many nodes in one call (max ${MAX_NODES_PER_PAYLOAD})`);
  }
  return { nodes, refs: state.refs, errors: state.errors };
}

/** Compiles the props of an existing node (update_node). Slot props become nested nodes. */
export function compileProps(
  type: string,
  props: Record<string, unknown>,
  ctx: CompileContext,
  path: string,
): { props: Record<string, unknown>; errors: string[] } {
  const state = { count: 0, errors: [] as string[], refs: {} as Record<string, string> };
  const compiled = compilePropValues(type, props, ctx, state, path, 1);
  return { props: compiled, errors: state.errors };
}

interface CompileState {
  count: number;
  errors: string[];
  refs: Record<string, string>;
}

function compileNode(
  spec: NodeSpec,
  ctx: CompileContext,
  state: CompileState,
  path: string,
  depth: number,
): PageNode {
  state.count += 1;
  if (depth > MAX_NODE_DEPTH) {
    state.errors.push(`${path}: nesting deeper than ${MAX_NODE_DEPTH} levels`);
  }
  if (!ctx.catalog.hasComponent(spec.type)) {
    state.errors.push(
      `${path}: unknown component type "${spec.type}". Use one of the types in the component index.`,
    );
  }
  if (spec.ref !== undefined) {
    if (state.refs[spec.ref] !== undefined) {
      state.errors.push(`${path}: duplicate ref "${spec.ref}"`);
    }
  }
  const id = ctx.createId();
  if (spec.ref !== undefined && state.refs[spec.ref] === undefined) {
    state.refs[spec.ref] = id;
  }

  const node: PageNode = { id, type: spec.type };
  const props = compilePropValues(spec.type, spec.props ?? {}, ctx, state, path, depth);
  if (Object.keys(props).length > 0) {
    node.props = props;
  }
  if (spec.children && spec.children.length > 0) {
    node.children = spec.children.map((child, index) =>
      compileNode(child, ctx, state, `${path}.children[${index}]`, depth + 1),
    );
  }
  return node;
}

function compilePropValues(
  type: string,
  props: Record<string, unknown>,
  ctx: CompileContext,
  state: CompileState,
  path: string,
  depth: number,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(props)) {
    const propPath = `${path}.props.${name}`;
    if (FORBIDDEN_KEYS.has(name)) {
      state.errors.push(`${propPath}: "${name}" is not a valid prop name`);
      continue;
    }
    const definition = ctx.catalog.findProp(type, name);
    if (!definition) {
      state.errors.push(
        `${propPath}: unknown prop "${name}" on ${type}. Call get_component_docs for ${type} to see its props.`,
      );
      continue;
    }
    if (definition.type === "slot") {
      const slotNode = compileSlotValue(value, ctx, state, propPath, depth);
      if (slotNode) out[name] = slotNode;
      continue;
    }
    const problem = checkPlainValue(definition, value, ctx);
    if (problem) {
      state.errors.push(`${propPath}: ${problem}`);
      continue;
    }
    out[name] = value;
  }
  return out;
}

function compileSlotValue(
  value: unknown,
  ctx: CompileContext,
  state: CompileState,
  path: string,
  depth: number,
): PageNode | undefined {
  const parsed = NodeSpecSchema.safeParse(value);
  if (!parsed.success) {
    state.errors.push(
      `${path}: a slot prop takes a node object such as {"type": "TablerIcon", "props": {...}}`,
    );
    return undefined;
  }
  return compileNode(parsed.data, ctx, state, path, depth + 1);
}

/** Checks a non-slot value against its definition. Returns a message, or null when it is fine. */
function checkPlainValue(
  definition: CatalogPropDefinition,
  value: unknown,
  ctx: CompileContext,
): string | null {
  switch (definition.type) {
    case "boolean":
      return typeof value === "boolean" ? null : `expects true or false`;
    case "number":
      return typeof value === "number" && Number.isFinite(value) ? null : `expects a number`;
    case "select": {
      if (typeof value !== "string") {
        return `expects one of ${optionValues(definition).join(", ")}`;
      }
      if (
        definition.options &&
        definition.options.length > 0 &&
        !definition.options.some((option) => option.value === value)
      ) {
        return `"${value}" is not one of ${optionValues(definition).join(", ")}`;
      }
      return null;
    }
    case "numberSelect": {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        return `expects one of ${numberOptionValues(definition).join(", ")}`;
      }
      if (
        definition.numberOptions &&
        definition.numberOptions.length > 0 &&
        !definition.numberOptions.some((option) => option.value === value)
      ) {
        return `${value} is not one of ${numberOptionValues(definition).join(", ")}`;
      }
      return null;
    }
    case "icon": {
      if (typeof value !== "string") return `expects an icon name such as IconStar`;
      return ctx.catalog.hasIcon(value)
        ? null
        : `unknown icon "${value}". Use search_icons to find a valid name.`;
    }
    case "string":
    case "color":
    case "fontFamily":
    case "children":
    case "spacing":
    case "size":
    case "sizing":
    case "position":
    case "fontSize":
    case "flex":
    case "iconSize":
    case "breakpoint":
    case "opacity":
      return checkScalar(value);
    default:
      return null;
  }
}

function checkScalar(value: unknown): string | null {
  if (typeof value === "string") {
    return value.length > MAX_STRING_CHARS
      ? `text is longer than ${MAX_STRING_CHARS} characters`
      : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) return null;
  if (typeof value === "boolean") return null;
  return `expects text or a number`;
}

function optionValues(definition: CatalogPropDefinition): string[] {
  return (definition.options ?? []).map((option) => option.value);
}

function numberOptionValues(definition: CatalogPropDefinition): string[] {
  return (definition.numberOptions ?? []).map((option) => String(option.value));
}
