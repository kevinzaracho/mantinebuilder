import Anthropic from "@anthropic-ai/sdk";
import type { ToolRunResult } from "./tools/runner";
import type { ToolDefinition } from "./tools/schemas";

/**
 * The agent loop. Each turn streams one Messages request, runs the requested tools in order, and
 * sends their results back in one user message, until Claude stops. Failures are reported as
 * `error` events (and in the result) instead of being thrown, so the UI can show them in place.
 *
 * Requests go to the Mantine Builder proxy in the browser (`baseURL = <api>/api/ai`), or straight to
 * the API in tests. The loop does not know which.
 */

export type AgentEffort = "low" | "medium" | "high" | "xhigh" | "max";

export type AgentErrorCode =
  | "rate_limited"
  | "overloaded"
  | "api_error"
  | "invalid_tool_input"
  | "tool_input_truncated"
  | "max_turns"
  | "unknown";

export type AgentEvent =
  | { type: "text"; delta: string }
  | { type: "thinking"; delta: string }
  | { type: "tool_start"; id: string; name: string }
  /** A tool input while it streams. `partialJson` is the whole input so far, not the new fragment. */
  | { type: "tool_partial"; id: string; name: string; partialJson: string }
  | { type: "tool_done"; id: string; name: string; isError: boolean; content: string }
  | {
      type: "usage";
      inputTokens: number;
      outputTokens: number;
      cacheReadInputTokens: number;
      cacheCreationInputTokens: number;
    }
  | { type: "error"; code: AgentErrorCode; message: string }
  | { type: "done"; stopReason: string | null; turns: number };

export interface AgentError {
  code: AgentErrorCode;
  message: string;
}

export interface ToolCall {
  id: string;
  name: string;
  input: unknown;
}

export interface RunAgentOptions {
  client: Anthropic;
  model: string;
  /** The stable system prompt. It is sent with cache_control so repeated turns hit the cache. */
  system: string;
  tools: readonly ToolDefinition[];
  /** The conversation so far. The new user message goes last. It is not mutated. */
  messages: Anthropic.Beta.Messages.BetaMessageParam[];
  /** Runs one tool call (see createToolRunner). Called in order, one call at a time. */
  executeTool: (call: ToolCall) => ToolRunResult | Promise<ToolRunResult>;
  onEvent?: ((event: AgentEvent) => void) | undefined;
  signal?: AbortSignal | undefined;
  /** Thinking depth. Default "medium". Use "high" for building a page or theme from scratch. */
  effort?: AgentEffort | undefined;
  /** Output cap per turn. Default 32000, the same as the proxy's limit. */
  maxTokens?: number | undefined;
  /** Upper bound on model turns in one run. Default 25. */
  maxTurns?: number | undefined;
  /** Whether the thinking summary streams to the UI. Default "summarized". */
  thinkingDisplay?: "summarized" | "omitted" | undefined;
}

export interface RunAgentResult {
  /** The full conversation, including every assistant and tool turn of this run. */
  messages: Anthropic.Beta.Messages.BetaMessageParam[];
  stopReason: string | null;
  turns: number;
  /** Set when the run ended on a refusal: the policy category, or null. */
  refusalCategory: string | null;
  error: AgentError | null;
}

const DEFAULT_MAX_TOKENS = 32000;
const DEFAULT_MAX_TURNS = 25;
const MAX_JSON_RETRIES = 2;
/** Block types the model keeps to itself. They are left out of an echo that follows a mid-output fallback. */
const MODEL_INTERNAL_BLOCKS = new Set(["thinking", "redacted_thinking", "tool_use"]);
/** Block types that accept `cache_control`. Thinking blocks do not. */
const CACHEABLE_BLOCK_TYPES = new Set(["text", "image", "tool_use", "tool_result", "document"]);

type BetaMessage = Anthropic.Beta.Messages.BetaMessage;
type BetaContentBlock = Anthropic.Beta.Messages.BetaContentBlock;
type BetaContentBlockParam = Anthropic.Beta.Messages.BetaContentBlockParam;
type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type CacheableBlockParam = Extract<
  BetaContentBlockParam,
  { type: "text" | "image" | "tool_use" | "tool_result" | "document" }
>;

export async function runAgent(options: RunAgentOptions): Promise<RunAgentResult> {
  const emit = (event: AgentEvent): void => options.onEvent?.(event);
  const history: BetaMessageParam[] = [...options.messages];
  const maxTurns = options.maxTurns ?? DEFAULT_MAX_TURNS;
  const system = [
    { type: "text" as const, text: options.system, cache_control: { type: "ephemeral" as const } },
  ];
  const tools = options.tools.map(toApiTool);

  let turns = 0;
  let stopReason: string | null = null;
  let refusalCategory: string | null = null;
  let error: AgentError | null = null;

  const fail = (code: AgentErrorCode, message: string): void => {
    error = { code, message };
    emit({ type: "error", code, message });
  };

  try {
    let finished = false;
    while (!finished) {
      if (turns >= maxTurns) {
        fail("max_turns", `The run stopped after ${maxTurns} turns.`);
        stopReason = "max_turns";
        break;
      }
      turns += 1;
      const message = await streamTurn({ ...options, history, system, tools, emit });
      emit({
        type: "usage",
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
        cacheReadInputTokens: message.usage.cache_read_input_tokens ?? 0,
        cacheCreationInputTokens: message.usage.cache_creation_input_tokens ?? 0,
      });
      stopReason = message.stop_reason;
      const toolUses = message.content.filter((block) => block.type === "tool_use");

      if (stopReason === "refusal") {
        refusalCategory = message.stop_details?.category ?? null;
        finished = true;
        break;
      }
      if (stopReason === "max_tokens" && toolUses.length > 0) {
        // A cut-off tool input can look complete. Never run it.
        fail(
          "tool_input_truncated",
          "The output limit was reached while a tool input was being written.",
        );
        finished = true;
        break;
      }
      if (stopReason === "pause_turn") {
        history.push({ role: "assistant", content: echoableContent(message.content) });
        continue;
      }
      if (toolUses.length === 0) {
        history.push({ role: "assistant", content: echoableContent(message.content) });
        finished = true;
        break;
      }
      // Every tool_use gets a tool_result, even after an abort, so the transcript stays valid.
      history.push({ role: "assistant", content: echoableContent(message.content) });
      const results: Anthropic.Beta.Messages.BetaToolResultBlockParam[] = [];
      for (const block of toolUses) {
        const outcome: ToolRunResult = options.signal?.aborted
          ? { content: JSON.stringify({ error: "Cancelled before it ran." }), isError: true }
          : await options.executeTool({ id: block.id, name: block.name, input: block.input });
        emit({
          type: "tool_done",
          id: block.id,
          name: block.name,
          isError: outcome.isError,
          content: outcome.content,
        });
        results.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: outcome.content,
          ...(outcome.isError ? { is_error: true } : {}),
        });
      }
      history.push({ role: "user", content: results });
      if (options.signal?.aborted) {
        stopReason = "aborted";
        finished = true;
      }
    }
  } catch (caught) {
    if (options.signal?.aborted || isAbortError(caught)) {
      stopReason = "aborted";
    } else {
      stopReason = "error";
      fail(classifyError(caught), describeError(caught));
    }
  }

  emit({ type: "done", stopReason, turns });
  return { messages: history, stopReason, turns, refusalCategory, error };
}

interface StreamTurnInput extends Omit<
  RunAgentOptions,
  "executeTool" | "messages" | "system" | "tools"
> {
  history: BetaMessageParam[];
  system: { type: "text"; text: string; cache_control: { type: "ephemeral" } }[];
  tools: Anthropic.Beta.Messages.BetaTool[];
  emit: (event: AgentEvent) => void;
}

/**
 * Streams one turn and returns the final message. A tool input the SDK cannot parse at all makes
 * `finalMessage()` reject. That turn was never appended, so it is simply sent again, up to
 * MAX_JSON_RETRIES times in a row. Other errors propagate.
 */
async function streamTurn(input: StreamTurnInput): Promise<BetaMessage> {
  let jsonFailures = 0;
  for (;;) {
    // `json` is the tool input streamed so far. The SDK's `inputJson` event carries only the new
    // fragment, so the text is accumulated here and every tool_partial event carries all of it.
    let currentTool: { id: string; name: string; json: string } | null = null;
    const stream = input.client.beta.messages.stream(
      {
        model: input.model,
        max_tokens: input.maxTokens ?? DEFAULT_MAX_TOKENS,
        system: input.system,
        tools: input.tools,
        messages: withHistoryBreakpoint(input.history),
        thinking: { type: "adaptive", display: input.thinkingDisplay ?? "summarized" },
        output_config: { effort: input.effort ?? "medium" },
      },
      input.signal ? { signal: input.signal } : undefined,
    );
    stream.on("text", (delta) => input.emit({ type: "text", delta }));
    stream.on("thinking", (delta) => input.emit({ type: "thinking", delta }));
    stream.on("streamEvent", (event) => {
      if (event.type === "content_block_start" && event.content_block.type === "tool_use") {
        currentTool = { id: event.content_block.id, name: event.content_block.name, json: "" };
        input.emit({ type: "tool_start", id: currentTool.id, name: currentTool.name });
      } else if (event.type === "content_block_stop") {
        currentTool = null;
      }
    });
    stream.on("inputJson", (fragment: string) => {
      if (currentTool) {
        currentTool.json += fragment;
        input.emit({
          type: "tool_partial",
          id: currentTool.id,
          name: currentTool.name,
          partialJson: currentTool.json,
        });
      }
    });

    try {
      return await stream.finalMessage();
    } catch (caught) {
      if (isToolJsonError(caught) && jsonFailures < MAX_JSON_RETRIES) {
        jsonFailures += 1;
        continue;
      }
      throw caught;
    }
  }
}

/**
 * The moving cache breakpoint. It goes on the last cacheable block of the last message, so each
 * request reads everything before it from the cache and writes only what the turn just added. The
 * earlier breakpoint (the system prompt, with the tools before it) stays where it is.
 *
 * Every string message is sent as a one-block text array, on every turn, so a message has the same
 * bytes whether or not it is the last one. Returns a new array: the caller's history is not changed
 * and never gets a marker; the marker only lands on the copy sent for this turn.
 */
export function withHistoryBreakpoint(messages: BetaMessageParam[]): BetaMessageParam[] {
  const lastIndex = messages.length - 1;
  const marker = { type: "ephemeral" as const };
  return messages.map((message, index) => {
    // The history only holds user and assistant turns; a system message passes through untouched.
    if (message.role === "system") return message;
    const blocks: BetaContentBlockParam[] =
      typeof message.content === "string"
        ? [{ type: "text", text: message.content }]
        : message.content;
    const target = index === lastIndex ? findLastCacheable(blocks) : -1;
    if (target === -1) return { ...message, content: blocks };
    return {
      ...message,
      content: blocks.map((block, blockIndex) =>
        blockIndex === target && isCacheable(block) ? { ...block, cache_control: marker } : block,
      ),
    };
  });
}

function isCacheable(block: BetaContentBlockParam): block is CacheableBlockParam {
  return CACHEABLE_BLOCK_TYPES.has(block.type);
}

function findLastCacheable(blocks: BetaContentBlockParam[]): number {
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (block && isCacheable(block)) return index;
  }
  return -1;
}

function toApiTool(tool: ToolDefinition): Anthropic.Beta.Messages.BetaTool {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema as Anthropic.Beta.Messages.BetaTool.InputSchema,
    ...(tool.eagerInputStreaming ? { eager_input_streaming: true } : {}),
  };
}

/**
 * The content to send back as the assistant turn. After a mid-output fallback, the model's own
 * thinking and tool blocks from before the boundary are left out, as the API documents.
 */
function echoableContent(content: BetaContentBlock[]): BetaContentBlock[] {
  let boundary = -1;
  content.forEach((block, index) => {
    if (block.type === "fallback") boundary = index;
  });
  if (boundary === -1) {
    return content;
  }
  return content.filter(
    (block, index) => index > boundary || !MODEL_INTERNAL_BLOCKS.has(block.type),
  );
}

function isToolJsonError(caught: unknown): boolean {
  return (
    caught instanceof Error &&
    !(caught instanceof Anthropic.APIError) &&
    caught.message.includes("Unable to parse tool parameter JSON")
  );
}

function isAbortError(caught: unknown): boolean {
  return caught instanceof Anthropic.APIUserAbortError;
}

function classifyError(caught: unknown): AgentErrorCode {
  if (caught instanceof Anthropic.APIError) {
    if (caught.status === 429) return "rate_limited";
    if (caught.status === 529 || caught.status === 503) return "overloaded";
    return "api_error";
  }
  if (isToolJsonError(caught)) return "invalid_tool_input";
  return "unknown";
}

function describeError(caught: unknown): string {
  if (caught instanceof Error) {
    return caught.message.slice(0, 500);
  }
  return "The request failed.";
}
