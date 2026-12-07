import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vite-plus/test";
import {
  runAgent,
  withHistoryBreakpoint,
  type AgentEvent,
  type RunAgentOptions,
  type ToolCall,
} from "./run-agent";
import { toolsForMode } from "./tools/schemas";

/*
 * The SDK client is replaced by a scripted fake: each call to `beta.messages.stream` consumes one
 * scripted turn, emits the scripted stream events to the listeners, and resolves `finalMessage()`
 * with the scripted message (or rejects with the scripted error).
 */

type StreamEvent =
  | { kind: "text"; delta: string }
  | { kind: "thinking"; delta: string }
  | { kind: "tool_start"; id: string; name: string }
  /** One `input_json_delta` fragment, as the SDK's inputJson event carries it */
  | { kind: "partial"; fragment: string }
  | { kind: "tool_stop" };

interface ScriptedTurn {
  events?: StreamEvent[];
  message?: Record<string, unknown>;
  error?: unknown;
}

interface FakeClient {
  client: Anthropic;
  requests: Array<Record<string, unknown>>;
  requestOptions: Array<Record<string, unknown> | undefined>;
}

function fakeClient(turns: ScriptedTurn[]): FakeClient {
  const requests: Array<Record<string, unknown>> = [];
  const requestOptions: Array<Record<string, unknown> | undefined> = [];
  let next = 0;
  const client = {
    beta: {
      messages: {
        stream: (params: Record<string, unknown>, options?: Record<string, unknown>) => {
          requests.push(structuredClone(params));
          requestOptions.push(options);
          const turn = turns[next];
          next += 1;
          if (!turn) throw new Error("no scripted turn left");
          const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
          const emit = (name: string, ...args: unknown[]) => {
            for (const listener of listeners.get(name) ?? []) listener(...args);
          };
          const stream = {
            on(name: string, listener: (...args: unknown[]) => void) {
              listeners.set(name, [...(listeners.get(name) ?? []), listener]);
              return stream;
            },
            async finalMessage() {
              for (const event of turn.events ?? []) {
                if (event.kind === "text") emit("text", event.delta, event.delta);
                if (event.kind === "thinking") emit("thinking", event.delta, event.delta);
                if (event.kind === "tool_start") {
                  emit("streamEvent", {
                    type: "content_block_start",
                    content_block: { type: "tool_use", id: event.id, name: event.name },
                  });
                }
                if (event.kind === "partial") emit("inputJson", event.fragment, {});
                if (event.kind === "tool_stop") emit("streamEvent", { type: "content_block_stop" });
              }
              if (turn.error) throw turn.error;
              return turn.message;
            },
          };
          return stream;
        },
      },
    },
  } as unknown as Anthropic;
  return { client, requests, requestOptions };
}

function message(
  content: Array<Record<string, unknown>>,
  stopReason = "end_turn",
  extra: Record<string, unknown> = {},
) {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    usage: {
      input_tokens: 120,
      output_tokens: 40,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 90,
    },
    ...extra,
  };
}

const TOOL_USE = (id: string, name: string, input: unknown) => ({
  type: "tool_use",
  id,
  name,
  input,
});

function options(
  overrides: Partial<RunAgentOptions> & Pick<RunAgentOptions, "client">,
): RunAgentOptions {
  return {
    model: "claude-opus-5-5",
    system: "SYSTEM PROMPT",
    tools: toolsForMode("page"),
    messages: [{ role: "user", content: "Make a hero" }],
    executeTool: () => ({ content: '{"ok":true}', isError: false }),
    ...overrides,
  };
}

function collect(): { events: AgentEvent[]; onEvent: (event: AgentEvent) => void } {
  const events: AgentEvent[] = [];
  return { events, onEvent: (event) => events.push(event) };
}

describe("runAgent: a plain answer", () => {
  it("streams text, reports usage and finishes with end_turn", async () => {
    const fake = fakeClient([
      {
        events: [{ kind: "text", delta: "Done." }],
        message: message([{ type: "text", text: "Done." }]),
      },
    ]);
    const { events, onEvent } = collect();
    const result = await runAgent(options({ client: fake.client, onEvent }));

    expect(result.stopReason).toBe("end_turn");
    expect(result.turns).toBe(1);
    expect(result.error).toBeNull();
    expect(events).toContainEqual({ type: "text", delta: "Done." });
    expect(events).toContainEqual({
      type: "usage",
      inputTokens: 120,
      outputTokens: 40,
      cacheReadInputTokens: 90,
      cacheCreationInputTokens: 0,
    });
    expect(events.at(-1)).toEqual({ type: "done", stopReason: "end_turn", turns: 1 });
    expect(result.messages.at(-1)).toMatchObject({ role: "assistant" });
  });

  it("sends the system prompt with cache_control, adaptive thinking and medium effort by default", async () => {
    const fake = fakeClient([{ message: message([{ type: "text", text: "ok" }]) }]);
    await runAgent(options({ client: fake.client }));
    const request = fake.requests[0] ?? {};
    expect(request["system"]).toEqual([
      { type: "text", text: "SYSTEM PROMPT", cache_control: { type: "ephemeral" } },
    ]);
    expect(request["thinking"]).toEqual({ type: "adaptive", display: "summarized" });
    expect(request["output_config"]).toEqual({ effort: "medium" });
    expect(request["max_tokens"]).toBe(32000);
    expect(request["model"]).toBe("claude-opus-5-5");
  });

  it("passes the effort and the signal through", async () => {
    const fake = fakeClient([{ message: message([{ type: "text", text: "ok" }]) }]);
    const controller = new AbortController();
    await runAgent(options({ client: fake.client, effort: "high", signal: controller.signal }));
    expect(fake.requests[0]?.["output_config"]).toEqual({ effort: "high" });
    expect(fake.requestOptions[0]).toEqual({ signal: controller.signal });
  });

  it("does not mutate the messages it was given", async () => {
    const fake = fakeClient([{ message: message([{ type: "text", text: "ok" }]) }]);
    const input = [{ role: "user" as const, content: "hi" }];
    await runAgent(options({ client: fake.client, messages: input }));
    expect(input).toEqual([{ role: "user", content: "hi" }]);
  });
});

describe("runAgent: tools", () => {
  it("runs the requested tools in order and sends all results in one user message", async () => {
    const calls: ToolCall[] = [];
    const fake = fakeClient([
      {
        events: [
          { kind: "tool_start", id: "toolu_1", name: "get_page" },
          { kind: "tool_stop" },
          { kind: "tool_start", id: "toolu_2", name: "get_theme" },
          { kind: "tool_stop" },
        ],
        message: message(
          [TOOL_USE("toolu_1", "get_page", {}), TOOL_USE("toolu_2", "get_theme", {})],
          "tool_use",
        ),
      },
      { message: message([{ type: "text", text: "All set." }]) },
    ]);
    const { events, onEvent } = collect();
    const result = await runAgent(
      options({
        client: fake.client,
        onEvent,
        executeTool: (call) => {
          calls.push(call);
          return { content: JSON.stringify({ for: call.name }), isError: false };
        },
      }),
    );

    expect(calls.map((call) => call.id)).toEqual(["toolu_1", "toolu_2"]);
    expect(result.stopReason).toBe("end_turn");
    expect(result.turns).toBe(2);
    expect(events).toContainEqual({ type: "tool_start", id: "toolu_1", name: "get_page" });
    expect(events).toContainEqual({
      type: "tool_done",
      id: "toolu_1",
      name: "get_page",
      isError: false,
      content: '{"for":"get_page"}',
    });

    const secondRequestMessages = fake.requests[1]?.["messages"] as Array<{
      role: string;
      content: unknown;
    }>;
    const toolResults = secondRequestMessages.at(-1);
    expect(toolResults?.role).toBe("user");
    expect(toolResults?.content).toEqual([
      { type: "tool_result", tool_use_id: "toolu_1", content: '{"for":"get_page"}' },
      {
        type: "tool_result",
        tool_use_id: "toolu_2",
        content: '{"for":"get_theme"}',
        cache_control: { type: "ephemeral" },
      },
    ]);
  });

  it("marks failed tool results with is_error", async () => {
    const fake = fakeClient([
      {
        message: message(
          [TOOL_USE("toolu_9", "insert_nodes", { parentId: null, nodes: [] })],
          "tool_use",
        ),
      },
      { message: message([{ type: "text", text: "Retrying." }]) },
    ]);
    await runAgent(
      options({
        client: fake.client,
        executeTool: () => ({ content: '{"error":"bad"}', isError: true }),
      }),
    );
    const second = fake.requests[1]?.["messages"] as Array<{ content: unknown }>;
    expect(second.at(-1)?.content).toEqual([
      {
        type: "tool_result",
        tool_use_id: "toolu_9",
        content: '{"error":"bad"}',
        is_error: true,
        cache_control: { type: "ephemeral" },
      },
    ]);
  });

  it("streams tool input partials for the live preview", async () => {
    const fake = fakeClient([
      {
        events: [
          { kind: "tool_start", id: "toolu_3", name: "insert_nodes" },
          { kind: "partial", fragment: '{"parentId":null,"nodes":[{"type":"Ti' },
          { kind: "partial", fragment: 'tle"}' },
          { kind: "tool_stop" },
        ],
        message: message(
          [TOOL_USE("toolu_3", "insert_nodes", { parentId: null, nodes: [{ type: "Title" }] })],
          "tool_use",
        ),
      },
      { message: message([{ type: "text", text: "Added." }]) },
    ]);
    const { events, onEvent } = collect();
    await runAgent(options({ client: fake.client, onEvent }));
    const partials = events.filter((event) => event.type === "tool_partial");
    expect(partials).toHaveLength(2);
    // Each event carries the whole input so far, built from the fragments.
    expect(
      partials.map((event) => (event.type === "tool_partial" ? event.partialJson : "")),
    ).toEqual([
      '{"parentId":null,"nodes":[{"type":"Ti',
      '{"parentId":null,"nodes":[{"type":"Title"}',
    ]);
    expect(partials[1]).toEqual({
      type: "tool_partial",
      id: "toolu_3",
      name: "insert_nodes",
      partialJson: '{"parentId":null,"nodes":[{"type":"Title"}',
    });
  });

  it("stops after maxTurns when the model keeps asking for tools", async () => {
    const turn: ScriptedTurn = {
      message: message([TOOL_USE("toolu_x", "get_page", {})], "tool_use"),
    };
    const fake = fakeClient([turn, turn, turn]);
    const { events, onEvent } = collect();
    const result = await runAgent(options({ client: fake.client, onEvent, maxTurns: 2 }));
    expect(result.turns).toBe(2);
    expect(result.error).toEqual({ code: "max_turns", message: "The run stopped after 2 turns." });
    expect(events.at(-1)).toEqual({ type: "done", stopReason: "max_turns", turns: 2 });
  });
});

describe("runAgent: stop reasons", () => {
  it("stops on a refusal without running the tools that turn asked for", async () => {
    const executeTool = vi.fn(() => ({ content: "{}", isError: false }));
    const fake = fakeClient([
      {
        message: message(
          [TOOL_USE("toolu_r", "insert_nodes", { parentId: null, nodes: [] })],
          "refusal",
          { stop_details: { type: "refusal", category: "cyber", explanation: "No." } },
        ),
      },
    ]);
    const result = await runAgent(options({ client: fake.client, executeTool }));
    expect(executeTool).not.toHaveBeenCalled();
    expect(result.stopReason).toBe("refusal");
    expect(result.refusalCategory).toBe("cyber");
    expect(result.error).toBeNull();
  });

  it("reports a truncated tool input and does not run it", async () => {
    const executeTool = vi.fn(() => ({ content: "{}", isError: false }));
    const fake = fakeClient([
      {
        message: message(
          [TOOL_USE("toolu_t", "insert_nodes", { parentId: null, nodes: [{ type: "Ti" }] })],
          "max_tokens",
        ),
      },
    ]);
    const { events, onEvent } = collect();
    const result = await runAgent(options({ client: fake.client, executeTool, onEvent }));
    expect(executeTool).not.toHaveBeenCalled();
    expect(result.error?.code).toBe("tool_input_truncated");
    expect(events).toContainEqual({
      type: "error",
      code: "tool_input_truncated",
      message: "The output limit was reached while a tool input was being written.",
    });
  });

  it("ends normally on max_tokens for a text-only answer", async () => {
    const fake = fakeClient([
      { message: message([{ type: "text", text: "Part of the" }], "max_tokens") },
    ]);
    const result = await runAgent(options({ client: fake.client }));
    expect(result.stopReason).toBe("max_tokens");
    expect(result.error).toBeNull();
  });

  it("continues after pause_turn with the paused turn kept in the history", async () => {
    const fake = fakeClient([
      { message: message([{ type: "text", text: "Still working" }], "pause_turn") },
      { message: message([{ type: "text", text: "Finished." }]) },
    ]);
    const result = await runAgent(options({ client: fake.client }));
    expect(result.turns).toBe(2);
    expect(result.stopReason).toBe("end_turn");
    const second = fake.requests[1]?.["messages"] as Array<{ role: string }>;
    expect(second.map((entry) => entry.role)).toEqual(["user", "assistant"]);
  });

  it("echoes a turn with a fallback block without the model's own blocks from before it", async () => {
    const fake = fakeClient([
      {
        message: message(
          [
            { type: "thinking", thinking: "secret", signature: "sig" },
            { type: "text", text: "Partial" },
            {
              type: "fallback",
              from: { model: "claude-opus-5-5" },
              to: { model: "claude-opus-4-8" },
            },
            { type: "text", text: "Rest" },
          ],
          "end_turn",
        ),
      },
    ]);
    const result = await runAgent(options({ client: fake.client }));
    const echoed = result.messages.at(-1)?.content as Array<{ type: string }>;
    expect(echoed.map((block) => block.type)).toEqual(["text", "fallback", "text"]);
  });
});

describe("runAgent: errors", () => {
  it("retries a turn whose tool input was not parseable, then succeeds", async () => {
    const parseError = new Error(
      "Unable to parse tool parameter JSON from model. Please retry. Error: x. JSON: {",
    );
    const fake = fakeClient([
      { error: parseError },
      { message: message([{ type: "text", text: "Recovered." }]) },
    ]);
    const result = await runAgent(options({ client: fake.client }));
    expect(fake.requests).toHaveLength(2);
    expect(result.stopReason).toBe("end_turn");
    expect(result.error).toBeNull();
  });

  it("gives up after repeated tool JSON failures", async () => {
    const parseError = new Error("Unable to parse tool parameter JSON from model.");
    const fake = fakeClient([{ error: parseError }, { error: parseError }, { error: parseError }]);
    const { events, onEvent } = collect();
    const result = await runAgent(options({ client: fake.client, onEvent }));
    expect(fake.requests).toHaveLength(3);
    expect(result.error?.code).toBe("invalid_tool_input");
    expect(events.at(-1)).toEqual({ type: "done", stopReason: "error", turns: 1 });
  });

  it("maps a 429 to rate_limited and does not throw", async () => {
    const error = new Anthropic.RateLimitError(429, undefined, "slow down", new Headers());
    const fake = fakeClient([{ error }]);
    const { events, onEvent } = collect();
    const result = await runAgent(options({ client: fake.client, onEvent }));
    expect(result.error?.code).toBe("rate_limited");
    expect(events).toContainEqual({
      type: "error",
      code: "rate_limited",
      message: expect.stringContaining("slow down"),
    });
  });

  it("maps a 529 to overloaded and other API errors to api_error", async () => {
    const overloaded = fakeClient([
      { error: new Anthropic.InternalServerError(529, undefined, "busy", new Headers()) },
    ]);
    expect((await runAgent(options({ client: overloaded.client }))).error?.code).toBe("overloaded");
    const bad = fakeClient([
      { error: new Anthropic.BadRequestError(400, undefined, "bad", new Headers()) },
    ]);
    expect((await runAgent(options({ client: bad.client }))).error?.code).toBe("api_error");
  });

  it("treats a user abort as stopped, not as an error", async () => {
    const controller = new AbortController();
    controller.abort();
    const fake = fakeClient([{ error: new Anthropic.APIUserAbortError() }]);
    const { events, onEvent } = collect();
    const result = await runAgent(
      options({ client: fake.client, signal: controller.signal, onEvent }),
    );
    expect(result.stopReason).toBe("aborted");
    expect(result.error).toBeNull();
    expect(events.some((event) => event.type === "error")).toBe(false);
  });

  it("cancels the tools that have not run after an abort and keeps the transcript valid", async () => {
    const controller = new AbortController();
    const executeTool = vi.fn(() => {
      controller.abort();
      return { content: "{}", isError: false };
    });
    const fake = fakeClient([
      {
        message: message(
          [TOOL_USE("toolu_a", "get_page", {}), TOOL_USE("toolu_b", "get_theme", {})],
          "tool_use",
        ),
      },
    ]);
    const result = await runAgent(
      options({ client: fake.client, executeTool, signal: controller.signal }),
    );
    expect(executeTool).toHaveBeenCalledTimes(1);
    expect(result.stopReason).toBe("aborted");
    const results = result.messages.at(-1)?.content as Array<{
      tool_use_id: string;
      is_error?: boolean;
    }>;
    expect(results.map((entry) => entry.tool_use_id)).toEqual(["toolu_a", "toolu_b"]);
    expect(results[1]?.is_error).toBe(true);
  });
});

/** Where each cache_control marker sits in a request, as paths such as "messages.2.content.0". */
function breakpoints(request: Record<string, unknown>): string[] {
  const found: string[] = [];
  const system = (request["system"] ?? []) as Array<Record<string, unknown>>;
  system.forEach((block, index) => {
    if (block["cache_control"]) found.push(`system.${index}`);
  });
  const tools = (request["tools"] ?? []) as Array<Record<string, unknown>>;
  tools.forEach((tool, index) => {
    if (tool["cache_control"]) found.push(`tools.${index}`);
  });
  const messages = (request["messages"] ?? []) as Array<{ content: unknown }>;
  messages.forEach((message, messageIndex) => {
    if (typeof message.content === "string") return;
    (message.content as Array<Record<string, unknown>>).forEach((block, blockIndex) => {
      if (block["cache_control"]) found.push(`messages.${messageIndex}.content.${blockIndex}`);
    });
  });
  return found;
}

/** A JSON copy of a value with every cache_control marker removed, to compare prefixes. */
function withoutMarkers(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (key, inner: unknown) => (key === "cache_control" ? undefined : inner)),
  );
}

describe("runAgent: prompt caching", () => {
  const threeTurnRun = () =>
    fakeClient([
      { message: message([TOOL_USE("toolu_1", "get_page", {})], "tool_use") },
      {
        message: message(
          [TOOL_USE("toolu_2", "get_component_docs", { components: ["Title"] })],
          "tool_use",
        ),
      },
      { message: message([{ type: "text", text: "Done." }]) },
    ]);

  it("places the system breakpoint and one history breakpoint on the last block, moved each turn", async () => {
    const fake = threeTurnRun();
    await runAgent(options({ client: fake.client }));

    // Turn 1: the user's text is the last block (a string is wrapped so it can carry the marker).
    expect(breakpoints(fake.requests[0] ?? {})).toEqual(["system.0", "messages.0.content.0"]);
    // Turn 2: the tool_result user message is the last one.
    expect(breakpoints(fake.requests[1] ?? {})).toEqual(["system.0", "messages.2.content.0"]);
    // Turn 3: the marker has moved forward again, and no earlier message keeps one.
    expect(breakpoints(fake.requests[2] ?? {})).toEqual(["system.0", "messages.4.content.0"]);
  });

  it("sends the earlier messages exactly as they were, without a marker", async () => {
    const fake = threeTurnRun();
    await runAgent(options({ client: fake.client }));

    const second = fake.requests[1] ?? {};
    expect((second["messages"] as unknown[])[0]).toEqual({
      role: "user",
      content: [{ type: "text", text: "Make a hero" }],
    });
    expect(breakpoints(second)).not.toContain("messages.0.content.0");
  });

  it("sends the same tools and system on every turn, so the prefix is byte-stable", async () => {
    const fake = threeTurnRun();
    await runAgent(options({ client: fake.client }));

    const [first, ...rest] = fake.requests;
    for (const request of rest) {
      expect(JSON.stringify(request?.["tools"])).toBe(JSON.stringify(first?.["tools"]));
      expect(JSON.stringify(request?.["system"])).toBe(JSON.stringify(first?.["system"]));
    }
  });

  it("makes each request's messages extend the previous request's, once the markers are removed", async () => {
    const fake = threeTurnRun();
    await runAgent(options({ client: fake.client }));

    for (let turn = 1; turn < fake.requests.length; turn += 1) {
      const previous = withoutMarkers(fake.requests[turn - 1]?.["messages"]) as unknown[];
      const current = withoutMarkers(fake.requests[turn]?.["messages"]) as unknown[];
      expect(current.slice(0, previous.length)).toEqual(previous);
    }
  });

  it("keeps the markers out of the transcript the run returns", async () => {
    const fake = threeTurnRun();
    const result = await runAgent(options({ client: fake.client }));
    expect(JSON.stringify(result.messages)).not.toContain("cache_control");
  });
});

describe("withHistoryBreakpoint", () => {
  it("sends a string message as a text block, with the marker on the last one", () => {
    const out = withHistoryBreakpoint([
      { role: "user", content: "first" },
      { role: "assistant", content: "second" },
    ]);
    expect(out).toEqual([
      { role: "user", content: [{ type: "text", text: "first" }] },
      {
        role: "assistant",
        content: [{ type: "text", text: "second", cache_control: { type: "ephemeral" } }],
      },
    ]);
  });

  it("wraps a string message so the marker has a block to sit on", () => {
    const out = withHistoryBreakpoint([{ role: "user", content: "hi" }]);
    expect(out).toEqual([
      {
        role: "user",
        content: [{ type: "text", text: "hi", cache_control: { type: "ephemeral" } }],
      },
    ]);
  });

  it("skips thinking blocks, which take no cache_control", () => {
    const out = withHistoryBreakpoint([
      {
        role: "assistant",
        content: [
          { type: "thinking", thinking: "...", signature: "sig" },
          { type: "tool_use", id: "toolu_1", name: "get_page", input: {} },
        ],
      },
    ]);
    expect(breakpoints({ messages: out })).toEqual(["messages.0.content.1"]);
    expect(out[0]?.content).toHaveLength(2);
  });

  it("leaves a last message with nothing cacheable unchanged", () => {
    const input = [
      {
        role: "assistant" as const,
        content: [{ type: "thinking" as const, thinking: "", signature: "s" }],
      },
    ];
    expect(withHistoryBreakpoint(input)).toEqual(input);
  });

  it("does not change the input", () => {
    const input = [{ role: "user" as const, content: [{ type: "text" as const, text: "a" }] }];
    const snapshot = JSON.stringify(input);
    withHistoryBreakpoint(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
