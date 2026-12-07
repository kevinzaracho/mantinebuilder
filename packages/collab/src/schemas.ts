import { z } from "zod";
import { PageNodeSchema, PageSettingsSchema } from "@mantinebuilder/shared/schemas";
import {
  MAX_NODE_DEPTH,
  MAX_NODES_PER_PAYLOAD,
  MAX_OPS_PER_MESSAGE,
  MAX_STRING_CHARS,
} from "./limits";
import { getOwn, isNodeValue, isPlainObject } from "./canonical";
import type { ClientMessage, ServerMessage } from "./protocol";
import type { DocKey, PageNode, PageOp } from "./types";

/*
 * Wire validation (zod 4). Parsing never throws. parseClientMessage and parseServerMessage return
 * { ok: true, value } or { ok: false, error } with a one-line description.
 */

// ---------------------------------------------------------------------------
// Payload limits
// ---------------------------------------------------------------------------

interface Measure {
  nodes: number;
  depth: number;
  longString: boolean;
}

/** Scans a plain value for strings over the limit (iterative, bounded by value size). */
function hasLongString(value: unknown): boolean {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (typeof current === "string") {
      if (current.length > MAX_STRING_CHARS) return true;
    } else if (Array.isArray(current)) {
      stack.push(...current);
    } else if (isPlainObject(current)) {
      stack.push(...Object.keys(current).map((key) => getOwn(current, key)));
    }
  }
  return false;
}

/** Node count, depth (root = 1, children and slot values one deeper) and long strings. */
function measureTree(root: PageNode): Measure {
  const measure: Measure = { nodes: 0, depth: 0, longString: false };
  const stack: [PageNode, number][] = [[root, 1]];
  while (stack.length > 0) {
    const [node, depth] = stack.pop() ?? [root, 1];
    measure.nodes += 1;
    measure.depth = Math.max(measure.depth, depth);
    if (isPlainObject(node.props)) {
      for (const key of Object.keys(node.props)) {
        const value = getOwn(node.props, key);
        if (isNodeValue(value)) stack.push([value, depth + 1]);
        else if (hasLongString(value)) measure.longString = true;
      }
    }
    if (hasLongString(node.meta)) measure.longString = true;
    for (const child of node.children ?? []) stack.push([child, depth + 1]);
  }
  return measure;
}

function checkTrees(roots: readonly PageNode[]): string | null {
  let nodes = 0;
  for (const root of roots) {
    const measure = measureTree(root);
    nodes += measure.nodes;
    if (measure.depth > MAX_NODE_DEPTH) return `node tree deeper than ${MAX_NODE_DEPTH} levels`;
    if (measure.longString) return `string longer than ${MAX_STRING_CHARS} characters`;
  }
  if (nodes > MAX_NODES_PER_PAYLOAD) return `more than ${MAX_NODES_PER_PAYLOAD} nodes in one op`;
  return null;
}

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

const NodeIdSchema = z.string().min(1).max(200);
const OpIdSchema = z.string().min(1).max(200);
const IndexSchema = z.number().int().min(0).max(1_000_000_000);
const ParentRefSchema = z.union([z.null(), NodeIdSchema]);
const KeyListSchema = z.array(z.string().min(1).max(200)).max(MAX_OPS_PER_MESSAGE);
const EntriesSchema = z
  .record(z.string().min(1).max(200), z.unknown())
  .superRefine((entries, ctx) => {
    for (const key of Object.keys(entries)) {
      const value = getOwn(entries, key);
      if (isNodeValue(value)) {
        const problem = checkTrees([value]);
        if (problem) ctx.addIssue({ code: "custom", message: problem, path: [key] });
      } else if (hasLongString(value)) {
        ctx.addIssue({
          code: "custom",
          message: `string longer than ${MAX_STRING_CHARS} characters`,
          path: [key],
        });
      }
    }
  });

/** One node subtree in an op payload: shape, depth, size and string limits. */
const NodePayloadSchema = PageNodeSchema.superRefine((node, ctx) => {
  const problem = checkTrees([node]);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});

const ForestPayloadSchema = z.array(PageNodeSchema).superRefine((nodes, ctx) => {
  const problem = checkTrees(nodes);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});

// ---------------------------------------------------------------------------
// Doc keys
// ---------------------------------------------------------------------------

export const PageKeySchema = z.custom<`page:${string}`>(
  (value) => typeof value === "string" && /^page:\S{1,200}$/.test(value),
);
export const ThemeKeySchema = z.custom<`theme:${string}`>(
  (value) => typeof value === "string" && /^theme:\S{1,200}$/.test(value),
);
export const DocKeySchema = z.custom<DocKey>(
  (value) =>
    typeof value === "string" &&
    (/^page:\S{1,200}$/.test(value) || /^theme:\S{1,200}$/.test(value)),
);

// ---------------------------------------------------------------------------
// Ops
// ---------------------------------------------------------------------------

const PageOpUnion = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("node.insert"),
    parentId: ParentRefSchema,
    index: IndexSchema,
    node: NodePayloadSchema,
  }),
  z.object({ t: z.literal("node.remove"), nodeId: NodeIdSchema }),
  z.object({
    t: z.literal("node.move"),
    nodeId: NodeIdSchema,
    parentId: ParentRefSchema,
    index: IndexSchema,
  }),
  z.object({
    t: z.literal("node.props"),
    nodeId: NodeIdSchema,
    set: EntriesSchema.optional(),
    unset: KeyListSchema.optional(),
  }),
  z.object({
    t: z.literal("node.meta"),
    nodeId: NodeIdSchema,
    set: EntriesSchema.optional(),
    unset: KeyListSchema.optional(),
  }),
  z.object({ t: z.literal("node.type"), nodeId: NodeIdSchema, type: z.string().min(1).max(100) }),
  z.object({ t: z.literal("page.settings"), settings: PageSettingsSchema }),
  z.object({ t: z.literal("page.replace"), nodes: ForestPayloadSchema }),
]);

/**
 * zod leaves `settings` optional because undefined is allowed. The PageOp type requires the key,
 * so a parsed page.settings op always carries `settings` (undefined when absent on the wire).
 */
export const PageOpSchema = PageOpUnion.transform((op): PageOp =>
  op.t === "page.settings" ? { t: "page.settings", settings: op.settings } : op,
);

const ThemePathSchema = z
  .array(z.union([z.string().max(200), z.number().finite()]))
  .min(1)
  .max(50);

export const ThemeOpSchema = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("theme.set"),
    path: ThemePathSchema,
    value: z
      .unknown()
      .optional()
      .refine((value) => value === undefined || !hasLongString(value), {
        message: `string longer than ${MAX_STRING_CHARS} characters`,
      }),
  }),
  z.object({ t: z.literal("theme.replace"), json: z.record(z.string(), z.unknown()) }),
]);

export const PageEnvelopeSchema = z.object({ id: OpIdSchema, op: PageOpSchema });
export const ThemeEnvelopeSchema = z.object({ id: OpIdSchema, op: ThemeOpSchema });

// ---------------------------------------------------------------------------
// Documents (snapshots: no per-op size limits)
// ---------------------------------------------------------------------------

export const PageDocSchema = z.object({
  nodes: z.array(PageNodeSchema),
  settings: PageSettingsSchema,
});

export const ThemeDocSchema = z.object({ json: z.record(z.string(), z.unknown()) });

// ---------------------------------------------------------------------------
// Presence and peers
// ---------------------------------------------------------------------------

export const PeerSchema = z.object({
  clientId: NodeIdSchema,
  userId: NodeIdSchema,
  name: z.string().min(1).max(100),
  avatarUrl: z.string().max(2000).nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  role: z.enum(["owner", "editor", "viewer"]),
  isAgent: z.boolean().optional(),
});

export const PresenceStateSchema = z.object({
  location: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("project") }),
    z.object({ kind: z.literal("page"), id: NodeIdSchema }),
    z.object({ kind: z.literal("theme"), id: NodeIdSchema }),
  ]),
  cursor: z
    .object({ x: z.number().finite().min(0).max(1), y: z.number().finite().min(0).max(10_000_000) })
    .nullable(),
  selection: z.array(NodeIdSchema).max(1000),
  activity: z.enum(["idle", "editing", "typing", "generating"]).optional(),
});

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

const MAX_JSON_VALUES = 1_000_000;
const MAX_JSON_DEPTH = 400;

/** Iterative pre-check so that hostile input cannot exhaust the stack or memory inside zod. */
function jsonBudgetError(root: unknown): string | null {
  const stack: [unknown, number][] = [[root, 0]];
  let count = 0;
  while (stack.length > 0) {
    const [value, depth] = stack.pop() ?? [null, 0];
    count += 1;
    if (count > MAX_JSON_VALUES) return "message is too large";
    if (depth > MAX_JSON_DEPTH) return "message is nested too deeply";
    if (Array.isArray(value)) {
      for (const item of value) stack.push([item, depth + 1]);
    } else if (isPlainObject(value)) {
      for (const key of Object.keys(value)) stack.push([getOwn(value, key), depth + 1]);
    }
  }
  return null;
}

function fromZod<T>(result: z.ZodSafeParseResult<T>): ParseResult<T> {
  if (result.success) return { ok: true, value: result.data };
  const issue = result.error.issues[0];
  if (!issue) return { ok: false, error: "invalid message" };
  const path = issue.path.map((part) => String(part)).join(".");
  return { ok: false, error: path ? `${path}: ${issue.message}` : issue.message };
}

const SubscribeSchema = z.object({ type: z.literal("subscribe"), doc: DocKeySchema });
const UnsubscribeSchema = z.object({ type: z.literal("unsubscribe"), doc: DocKeySchema });
const SyncSchema = z.object({ type: z.literal("sync"), doc: DocKeySchema });
const ClientPresenceSchema = z.object({ type: z.literal("presence"), state: PresenceStateSchema });
const PageOpsSchema = z.object({
  type: z.literal("ops"),
  doc: PageKeySchema,
  ops: z.array(PageEnvelopeSchema).min(1).max(MAX_OPS_PER_MESSAGE),
});
const ThemeOpsSchema = z.object({
  type: z.literal("ops"),
  doc: ThemeKeySchema,
  ops: z.array(ThemeEnvelopeSchema).min(1).max(MAX_OPS_PER_MESSAGE),
});

function docKindOf(doc: unknown): "page" | "theme" | null {
  if (typeof doc !== "string") return null;
  if (doc.startsWith("page:")) return "page";
  if (doc.startsWith("theme:")) return "theme";
  return null;
}

export function parseClientMessage(json: unknown): ParseResult<ClientMessage> {
  const budget = jsonBudgetError(json);
  if (budget) return { ok: false, error: budget };
  if (!isPlainObject(json)) return { ok: false, error: "message must be an object" };
  switch (getOwn(json, "type")) {
    case "subscribe":
      return fromZod(SubscribeSchema.safeParse(json));
    case "unsubscribe":
      return fromZod(UnsubscribeSchema.safeParse(json));
    case "sync":
      return fromZod(SyncSchema.safeParse(json));
    case "presence":
      return fromZod(ClientPresenceSchema.safeParse(json));
    case "ops": {
      const kind = docKindOf(getOwn(json, "doc"));
      if (kind === "page") return fromZod(PageOpsSchema.safeParse(json));
      if (kind === "theme") return fromZod(ThemeOpsSchema.safeParse(json));
      return { ok: false, error: "doc: must be a page: or theme: key" };
    }
    default:
      return { ok: false, error: "type: unknown client message" };
  }
}

const PageSnapshotSchema = z.object({
  type: z.literal("snapshot"),
  doc: PageKeySchema,
  version: z.number().int().min(0),
  state: PageDocSchema,
});
const ThemeSnapshotSchema = z.object({
  type: z.literal("snapshot"),
  doc: ThemeKeySchema,
  version: z.number().int().min(0),
  state: ThemeDocSchema,
});
const PageServerOpsSchema = z.object({
  type: z.literal("ops"),
  doc: PageKeySchema,
  fromVersion: z.number().int().min(0),
  ops: z.array(PageEnvelopeSchema).min(1).max(MAX_OPS_PER_MESSAGE),
  clientId: NodeIdSchema,
});
const ThemeServerOpsSchema = z.object({
  type: z.literal("ops"),
  doc: ThemeKeySchema,
  fromVersion: z.number().int().min(0),
  ops: z.array(ThemeEnvelopeSchema).min(1).max(MAX_OPS_PER_MESSAGE),
  clientId: NodeIdSchema,
});

const RejectSchema = z.object({
  type: z.literal("reject"),
  doc: DocKeySchema,
  ids: z.array(OpIdSchema).max(MAX_OPS_PER_MESSAGE),
  reason: z.string().max(500),
});

export function parseServerMessage(json: unknown): ParseResult<ServerMessage> {
  const budget = jsonBudgetError(json);
  if (budget) return { ok: false, error: budget };
  if (!isPlainObject(json)) return { ok: false, error: "message must be an object" };
  const type = getOwn(json, "type");
  switch (type) {
    case "welcome":
      return fromZod(
        z
          .object({
            type: z.literal("welcome"),
            self: PeerSchema,
            peers: z.array(PeerSchema.extend({ state: PresenceStateSchema.nullable() })),
          })
          .safeParse(json),
      ) as ParseResult<ServerMessage>;
    case "snapshot": {
      const kind = docKindOf(getOwn(json, "doc"));
      if (kind === "page") return fromZod(PageSnapshotSchema.safeParse(json));
      if (kind === "theme") return fromZod(ThemeSnapshotSchema.safeParse(json));
      return { ok: false, error: "doc: must be a page: or theme: key" };
    }
    case "ops": {
      const kind = docKindOf(getOwn(json, "doc"));
      if (kind === "page") return fromZod(PageServerOpsSchema.safeParse(json));
      if (kind === "theme") return fromZod(ThemeServerOpsSchema.safeParse(json));
      return { ok: false, error: "doc: must be a page: or theme: key" };
    }
    case "reject":
      return fromZod(RejectSchema.safeParse(json));
    case "peer.join":
      return fromZod(z.object({ type: z.literal("peer.join"), peer: PeerSchema }).safeParse(json));
    case "peer.leave":
      return fromZod(
        z.object({ type: z.literal("peer.leave"), clientId: NodeIdSchema }).safeParse(json),
      );
    case "presence":
      return fromZod(
        z
          .object({
            type: z.literal("presence"),
            clientId: NodeIdSchema,
            state: PresenceStateSchema,
          })
          .safeParse(json),
      );
    case "error":
      return fromZod(
        z
          .object({
            type: z.literal("error"),
            code: z.string().max(100),
            message: z.string().max(1000),
          })
          .safeParse(json),
      );
    default:
      return { ok: false, error: "type: unknown server message" };
  }
}
