import { z } from "zod";

/**
 * Request policy for the Claude proxy. The browser sends a Messages request; this decides what
 * reaches Anthropic. Only the fields below pass, the model is forced, max_tokens is clamped,
 * server tools are refused, and server-side refusal fallback is always on.
 */

export const AI_MAX_BODY_BYTES = 8 * 1024 * 1024;
export const AI_MAX_TOKENS = 32_000;
export const AI_DEFAULT_MAX_TOKENS = 16_000;
/** The Messages API takes at most four cache_control breakpoints per request. */
const AI_MAX_CACHE_BREAKPOINTS = 4;
/** Refusal fallback: the requested model's default fallback, decided by the API by refusal category. */
export const AI_FALLBACK_BETA = "server-side-fallback-2026-07-01";
/** Beta values a client may request. Empty until a feature needs one. */
export const AI_ALLOWED_CLIENT_BETAS: readonly string[] = [];

const MAX_TEXT_CHARS = 200_000;
const MAX_MESSAGES = 300;
const MAX_TOOLS = 40;
const MAX_BLOCKS = 200;
const IMAGE_MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

const cacheControl = z.strictObject({
  type: z.literal("ephemeral"),
  ttl: z.enum(["5m", "1h"]).optional(),
});

const textBlock = z.looseObject({
  type: z.literal("text"),
  text: z.string().max(MAX_TEXT_CHARS),
  cache_control: cacheControl.optional(),
});

const imageBlock = z.looseObject({
  type: z.literal("image"),
  source: z.strictObject({
    type: z.literal("base64"),
    media_type: z.enum(IMAGE_MEDIA_TYPES),
    data: z.string().max(AI_MAX_BODY_BYTES),
  }),
  cache_control: cacheControl.optional(),
});

const toolUseBlock = z.looseObject({
  type: z.literal("tool_use"),
  id: z.string().min(1).max(200),
  name: z.string().min(1).max(200),
  input: z.record(z.string(), z.unknown()),
});

const toolResultBlock = z.looseObject({
  type: z.literal("tool_result"),
  tool_use_id: z.string().min(1).max(200),
  content: z
    .union([
      z.string().max(MAX_TEXT_CHARS),
      z.array(z.union([textBlock, imageBlock])).max(MAX_BLOCKS),
    ])
    .optional(),
  is_error: z.boolean().optional(),
  cache_control: cacheControl.optional(),
});

const thinkingBlock = z.looseObject({
  type: z.literal("thinking"),
  thinking: z.string().max(MAX_TEXT_CHARS * 5),
  signature: z.string().max(MAX_TEXT_CHARS * 5),
});

const redactedThinkingBlock = z.looseObject({
  type: z.literal("redacted_thinking"),
  data: z.string().max(MAX_TEXT_CHARS * 5),
});

/** A refusal-fallback marker from an earlier turn. The API defines it, so it passes through. */
const fallbackBlock = z.looseObject({ type: z.literal("fallback") });

const contentBlock = z.discriminatedUnion("type", [
  textBlock,
  imageBlock,
  toolUseBlock,
  toolResultBlock,
  thinkingBlock,
  redactedThinkingBlock,
  fallbackBlock,
]);

const messageSchema = z.strictObject({
  role: z.enum(["user", "assistant"]),
  content: z.union([z.string().max(MAX_TEXT_CHARS), z.array(contentBlock).min(1).max(MAX_BLOCKS)]),
});

/** A custom (client) tool only. A `type` other than "custom" would be a server tool, which is refused. */
const customToolSchema = z.strictObject({
  type: z.literal("custom").optional(),
  name: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  description: z.string().max(4_000).optional(),
  input_schema: z.looseObject({ type: z.literal("object") }),
  strict: z.boolean().optional(),
  eager_input_streaming: z.boolean().optional(),
  cache_control: cacheControl.optional(),
});

export const requestSchema = z.strictObject({
  /** Accepted for compatibility with SDK defaults. The proxy always uses the configured model. */
  model: z.string().max(100).optional(),
  messages: z.array(messageSchema).min(1).max(MAX_MESSAGES),
  system: z.union([z.string().max(MAX_TEXT_CHARS), z.array(textBlock).max(20)]).optional(),
  tools: z.array(customToolSchema).max(MAX_TOOLS).optional(),
  tool_choice: z
    .strictObject({
      type: z.enum(["auto", "none"]),
      disable_parallel_tool_use: z.boolean().optional(),
    })
    .optional(),
  thinking: z
    .strictObject({
      type: z.literal("adaptive"),
      display: z.enum(["summarized", "omitted"]).optional(),
    })
    .optional(),
  output_config: z.strictObject({ effort: z.enum(EFFORTS).optional() }).optional(),
  max_tokens: z.number().int().min(1).optional(),
  metadata: z.strictObject({ user_id: z.string().max(200).optional() }).optional(),
  cache_control: cacheControl.optional(),
  stream: z.literal(true, { message: "stream must be true" }),
});

export type ProxyRequest = z.infer<typeof requestSchema>;

/** The body sent to the Messages API, built only from the allowed fields. */
export interface UpstreamBody {
  model: string;
  max_tokens: number;
  messages: ProxyRequest["messages"];
  system?: ProxyRequest["system"];
  tools?: ProxyRequest["tools"];
  tool_choice?: ProxyRequest["tool_choice"];
  thinking?: ProxyRequest["thinking"];
  output_config?: ProxyRequest["output_config"];
  cache_control?: ProxyRequest["cache_control"];
  metadata: { user_id: string };
  stream: true;
  fallbacks: "default";
}

export type PolicyResult =
  | { ok: true; body: UpstreamBody; betas: string[]; maxTokensClamped: boolean }
  | { ok: false; message: string };

export interface PolicyOptions {
  model: string;
  /** Internal user id, sent as metadata.user_id. Never the email address. */
  userId: string;
  /** Beta values the client asked for in `anthropic-beta`. Only allowlisted ones pass. */
  requestedBetas?: readonly string[];
}

/** Checks a parsed JSON body against the policy and builds the upstream request. */
export function applyRequestPolicy(raw: unknown, options: PolicyOptions): PolicyResult {
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: formatIssues(parsed.error) };
  }
  const request = parsed.data;
  const breakpoints = countCacheBreakpoints(request);
  if (breakpoints > AI_MAX_CACHE_BREAKPOINTS) {
    return {
      ok: false,
      message: `At most ${AI_MAX_CACHE_BREAKPOINTS} cache_control breakpoints per request; this one has ${breakpoints}.`,
    };
  }
  const requested = request.max_tokens ?? AI_DEFAULT_MAX_TOKENS;
  const maxTokens = Math.min(requested, AI_MAX_TOKENS);

  const body: UpstreamBody = {
    model: options.model,
    max_tokens: maxTokens,
    messages: request.messages,
    metadata: { user_id: options.userId },
    stream: true,
    fallbacks: "default",
  };
  if (request.system !== undefined) body.system = request.system;
  if (request.tools !== undefined) body.tools = request.tools;
  if (request.tool_choice !== undefined) body.tool_choice = request.tool_choice;
  if (request.thinking !== undefined) body.thinking = request.thinking;
  if (request.output_config !== undefined) body.output_config = request.output_config;
  if (request.cache_control !== undefined) body.cache_control = request.cache_control;

  const betas = [
    AI_FALLBACK_BETA,
    ...(options.requestedBetas ?? []).filter((beta) => AI_ALLOWED_CLIENT_BETAS.includes(beta)),
  ];
  return {
    ok: true,
    body,
    betas: [...new Set(betas)],
    maxTokensClamped: requested > AI_MAX_TOKENS,
  };
}

/**
 * Counts the cache_control markers the request carries: the top-level one, and the ones on system
 * blocks, tools, message blocks and the text blocks nested in a tool result.
 */
function countCacheBreakpoints(request: ProxyRequest): number {
  let count = request.cache_control ? 1 : 0;
  if (Array.isArray(request.system)) {
    count += request.system.filter((block) => Boolean(block.cache_control)).length;
  }
  count += (request.tools ?? []).filter((tool) => Boolean(tool.cache_control)).length;
  for (const message of request.messages) {
    if (typeof message.content === "string") continue;
    for (const block of message.content) {
      if (block.cache_control) count += 1;
      if (block.type === "tool_result" && Array.isArray(block.content)) {
        count += block.content.filter((inner) => Boolean(inner.cache_control)).length;
      }
    }
  }
  return count;
}

/** Reads `anthropic-beta` (comma separated) into a list. */
export function parseBetaHeader(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((beta) => beta.trim())
    .filter((beta) => beta.length > 0);
}

function formatIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => {
      const where = issue.path.length > 0 ? issue.path.join(".") : "body";
      return `${where}: ${issue.message}`;
    })
    .join("; ");
}
