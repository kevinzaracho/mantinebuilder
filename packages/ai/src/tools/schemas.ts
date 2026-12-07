import { z } from "zod";
import { MAX_STRING_CHARS } from "@mantinebuilder/collab";
import { NodeSpecSchema } from "../nodes";

/** A JSON Schema object, as the Messages API expects for `input_schema`. */
export type JsonSchema = Record<string, unknown>;

export type ToolScope = "page" | "theme";

/** What a run edits: one page, or the project theme. */
export type AgentMode = "page" | "theme";

export interface ToolDefinition {
  name: string;
  scope: ToolScope;
  /** Written for the model: what the tool does, what it returns, and the rules it must follow. */
  description: string;
  /** JSON Schema sent to Claude. Kept in step with the zod validator below. */
  inputSchema: JsonSchema;
  /** Big inputs stream as they are generated (`eager_input_streaming`). The validator then matters. */
  eagerInputStreaming: boolean;
  /** Validates the parsed tool input. Eager streaming means the API no longer validates it. */
  input: z.ZodType;
}

const FORBIDDEN_SEGMENTS = new Set(["__proto__", "constructor", "prototype"]);
const nodeId = z.string().min(1).max(100);
/** Claude sometimes writes the page root as "", "root" or "null" instead of null. All three mean the root. */
const PAGE_ROOT_SPELLINGS = new Set(["", "root", "null"]);
export function normalizeParentId(value: unknown): unknown {
  if (typeof value === "string" && PAGE_ROOT_SPELLINGS.has(value.trim().toLowerCase())) {
    return null;
  }
  return value;
}
/** A container id, or null for the page root. The spellings above are read as null first. */
const parentId = z.preprocess(normalizeParentId, nodeId.nullable());
const pathSegment = z
  .string()
  .min(1)
  .max(100)
  .refine((segment) => !FORBIDDEN_SEGMENTS.has(segment), { message: "reserved path segment" });
const themePath = z.array(pathSegment).min(1).max(10);
const MAX_INDEX = 2000;

const getPageInput = z.strictObject({
  nodeId: nodeId.optional(),
});

const insertNodesInput = z.strictObject({
  parentId,
  index: z.number().int().min(0).max(MAX_INDEX).optional(),
  nodes: z.array(NodeSpecSchema).min(1).max(100),
});

const updateNodeInput = z
  .strictObject({
    nodeId,
    props: z.record(z.string().min(1).max(80), z.unknown()).optional(),
    unsetProps: z.array(z.string().min(1).max(80)).max(100).optional(),
    text: z.string().max(MAX_STRING_CHARS).optional(),
  })
  .refine(
    (value) =>
      value.props !== undefined || value.unsetProps !== undefined || value.text !== undefined,
    {
      message: "give at least one of props, unsetProps or text",
    },
  );

const removeNodesInput = z.strictObject({
  nodeIds: z.array(nodeId).min(1).max(200),
});

const moveNodeInput = z.strictObject({
  nodeId,
  parentId,
  index: z.number().int().min(0).max(MAX_INDEX),
});

const replaceNodeInput = z.strictObject({
  nodeId,
  node: NodeSpecSchema,
});

const setPageSettingsInput = z
  .strictObject({
    backgroundColor: z.string().min(1).max(60).nullable().optional(),
  })
  .refine((value) => value.backgroundColor !== undefined, {
    message: "give backgroundColor (a color, or null to reset)",
  });

const selectNodesInput = z.strictObject({
  nodeIds: z.array(nodeId).max(200),
});

const getComponentDocsInput = z.strictObject({
  components: z.array(z.string().min(1).max(80)).min(1).max(20),
});

const searchIconsInput = z.strictObject({
  query: z.string().min(1).max(80),
  limit: z.number().int().min(1).max(50).optional(),
});

const getThemeInput = z.strictObject({});

const updateThemeInput = z
  .strictObject({
    set: z
      .array(
        z.strictObject({
          path: themePath,
          value: z.unknown(),
        }),
      )
      .max(100)
      .optional(),
    unset: z.array(themePath).max(100).optional(),
  })
  .refine((value) => (value.set?.length ?? 0) + (value.unset?.length ?? 0) > 0, {
    message: "give at least one entry in set or unset",
  });

const generateColorScaleInput = z.strictObject({
  name: z
    .string()
    .regex(
      /^[a-zA-Z][a-zA-Z0-9-]{0,39}$/,
      "name: letters, digits and dashes, starting with a letter",
    ),
  baseColor: z.string().max(9),
});

const listFontsInput = z.strictObject({
  query: z.string().max(80).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

/** Nested node schema for the model, written out to a fixed depth (no $ref, so it stays simple). */
function nodeSpecJsonSchema(depth: number): JsonSchema {
  const properties: JsonSchema = {
    type: {
      type: "string",
      description: "Component type from the component index, for example Title or Button.",
    },
    props: {
      type: "object",
      description:
        "Prop values by name. A slot prop (type slot in get_component_docs) takes a node object of this same shape.",
      additionalProperties: true,
    },
    ref: {
      type: "string",
      description:
        "Optional name for this node. The result maps each ref to the id created for it.",
    },
  };
  if (depth > 0) {
    properties.children = {
      type: "array",
      description: "Child nodes, in order.",
      items: nodeSpecJsonSchema(depth - 1),
    };
  }
  return {
    type: "object",
    properties,
    required: ["type"],
    additionalProperties: false,
  };
}

const NODE_SPEC_SCHEMA = nodeSpecJsonSchema(3);

const nodeIdSchema = (description: string): JsonSchema => ({ type: "string", description });
/** A parent id: a container's id, or null for the page root (the validator also reads "root" and "" as null). */
const parentIdSchema = (description: string): JsonSchema => ({
  type: ["string", "null"],
  description,
});

/** Every tool, in the order the model sees them. Names and shapes are part of the contract. */
export const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "get_page",
    scope: "page",
    description:
      "Returns the page as a compact outline: each node's id, type, a short text, key prop values and children. Call it before editing to learn the ids. Pass nodeId to read one subtree.",
    inputSchema: {
      type: "object",
      properties: { nodeId: nodeIdSchema("Optional node id. Omit it for the whole page.") },
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: getPageInput,
  },
  {
    name: "insert_nodes",
    scope: "page",
    description:
      "Inserts nodes into a container, in order, starting at index (default: append). parentId null means the page root. Returns the new ids, keyed by each node's ref. Check get_component_docs for unfamiliar components. Nothing is applied if any node is invalid.",
    inputSchema: {
      type: "object",
      properties: {
        parentId: parentIdSchema(
          "Id of the container that receives the nodes, or null for the page root.",
        ),
        index: {
          type: "integer",
          minimum: 0,
          description: "Position among the parent's children. Omit to append.",
        },
        nodes: { type: "array", items: NODE_SPEC_SCHEMA, minItems: 1, maxItems: 100 },
      },
      required: ["parentId", "nodes"],
      additionalProperties: false,
    },
    eagerInputStreaming: true,
    input: insertNodesInput,
  },
  {
    name: "update_node",
    scope: "page",
    description:
      "Changes props of one node: props sets values, unsetProps removes props, text replaces the node's text (its children prop). Slot props take a node object.",
    inputSchema: {
      type: "object",
      properties: {
        nodeId: nodeIdSchema("Id of the node to change."),
        props: {
          type: "object",
          description: "Prop values to set, by name.",
          additionalProperties: true,
        },
        unsetProps: {
          type: "array",
          items: { type: "string" },
          description: "Prop names to remove.",
        },
        text: { type: "string", description: "New text for the node." },
      },
      required: ["nodeId"],
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: updateNodeInput,
  },
  {
    name: "remove_nodes",
    scope: "page",
    description: "Removes nodes and everything inside them. Returns the removed ids.",
    inputSchema: {
      type: "object",
      properties: {
        nodeIds: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 200 },
      },
      required: ["nodeIds"],
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: removeNodesInput,
  },
  {
    name: "move_node",
    scope: "page",
    description:
      "Moves a node to a new parent at a new index. The index counts after the node is removed from its old place.",
    inputSchema: {
      type: "object",
      properties: {
        nodeId: nodeIdSchema("Id of the node to move."),
        parentId: parentIdSchema("New parent id, or null for the page root."),
        index: { type: "integer", minimum: 0 },
      },
      required: ["nodeId", "parentId", "index"],
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: moveNodeInput,
  },
  {
    name: "replace_node",
    scope: "page",
    description:
      "Replaces a node, and its subtree, with a new node in the same place. The new node gets new ids. Use it for a full rewrite of one section.",
    inputSchema: {
      type: "object",
      properties: {
        nodeId: nodeIdSchema("Id of the node to replace."),
        node: NODE_SPEC_SCHEMA,
      },
      required: ["nodeId", "node"],
      additionalProperties: false,
    },
    eagerInputStreaming: true,
    input: replaceNodeInput,
  },
  {
    name: "set_page_settings",
    scope: "page",
    description: "Sets the canvas background color of the page. Pass null to reset it.",
    inputSchema: {
      type: "object",
      properties: {
        backgroundColor: {
          type: ["string", "null"],
          description: "A CSS color, or null to reset.",
        },
      },
      required: ["backgroundColor"],
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: setPageSettingsInput,
  },
  {
    name: "select_nodes",
    scope: "page",
    description:
      "Selects nodes and scrolls to them in the editor so the user sees what changed. Changes nothing.",
    inputSchema: {
      type: "object",
      properties: {
        nodeIds: { type: "array", items: { type: "string" }, maxItems: 200 },
      },
      required: ["nodeIds"],
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: selectNodesInput,
  },
  {
    name: "get_component_docs",
    scope: "page",
    description:
      "Returns props, allowed values, defaults and slot props for the named component types. Use it before you use a component you have not used in this conversation.",
    inputSchema: {
      type: "object",
      properties: {
        components: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 20 },
      },
      required: ["components"],
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: getComponentDocsInput,
  },
  {
    name: "search_icons",
    scope: "page",
    description:
      "Finds Tabler icon names by a word, for example 'star' or 'cart'. Use the returned names as icon prop values.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "A word or part of an icon name." },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: searchIconsInput,
  },
  {
    name: "get_theme",
    scope: "theme",
    description:
      "Returns the project's Mantine theme JSON: colors, primaryColor, fonts, radius, spacing.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    eagerInputStreaming: false,
    input: getThemeInput,
  },
  {
    name: "update_theme",
    scope: "theme",
    description:
      'Changes the Mantine theme. set assigns a value at a path (for example ["primaryColor"] or ["colors", "brand"]). A color scale is an array of 10 colors, so set the whole array at ["colors", name]. unset removes a path. Arrays are replaced whole, never merged.',
    inputSchema: {
      type: "object",
      properties: {
        set: {
          type: "array",
          items: {
            type: "object",
            properties: {
              path: { type: "array", items: { type: "string" }, minItems: 1 },
              value: { description: "The new JSON value. Not null." },
            },
            required: ["path", "value"],
            additionalProperties: false,
          },
        },
        unset: {
          type: "array",
          items: { type: "array", items: { type: "string" }, minItems: 1 },
        },
      },
      additionalProperties: false,
    },
    eagerInputStreaming: true,
    input: updateThemeInput,
  },
  {
    name: "generate_color_scale",
    scope: "theme",
    description:
      "Creates a 10-shade color scale from one hex color (base color at shade 6) and stores it at colors.<name>. Returns the scale.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Color name, for example brand or accent." },
        baseColor: { type: "string", description: "Hex color such as #3b5bdb." },
      },
      required: ["name", "baseColor"],
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: generateColorScaleInput,
  },
  {
    name: "list_fonts",
    scope: "theme",
    description:
      "Finds font families the app can load, by name. Use one of the names for fontFamily or headings.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
    eagerInputStreaming: false,
    input: listFontsInput,
  },
];

/**
 * The tools a run in `mode` gets. A page run also reads the theme (get_theme) so new sections
 * match the project's look, but it cannot change the theme.
 */
export function toolsForMode(mode: AgentMode): ToolDefinition[] {
  if (mode === "theme") {
    return TOOL_DEFINITIONS.filter((tool) => tool.scope === "theme");
  }
  return TOOL_DEFINITIONS.filter((tool) => tool.scope === "page" || tool.name === "get_theme");
}

export function findToolDefinition(name: string): ToolDefinition | undefined {
  return TOOL_DEFINITIONS.find((tool) => tool.name === name);
}
