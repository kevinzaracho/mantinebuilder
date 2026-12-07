import { describe, expect, it } from "vite-plus/test";
import { AI_FALLBACK_BETA, AI_MAX_TOKENS, applyRequestPolicy, parseBetaHeader } from "./policy";
import { readCappedText } from "./messages";
import { dailyLimitFor, nextUtcMidnight, utcDayStart } from "./quota";
import { parsePositiveInt, readAiConfig } from "./config";

const BASE = {
  messages: [{ role: "user", content: "Hello" }],
  stream: true,
};

function policy(raw: unknown, model = "claude-opus-5-5") {
  return applyRequestPolicy(raw, { model, userId: "user_1" });
}

describe("applyRequestPolicy: accepted requests", () => {
  it("builds the upstream body with the forced model, fallbacks and the internal user id", () => {
    const result = policy(
      { ...BASE, model: "claude-haiku-5-5", max_tokens: 500 },
      "claude-opus-5-5",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body).toEqual({
      model: "claude-opus-5-5",
      max_tokens: 500,
      messages: [{ role: "user", content: "Hello" }],
      metadata: { user_id: "user_1" },
      stream: true,
      fallbacks: "default",
    });
    expect(result.betas).toEqual([AI_FALLBACK_BETA]);
    expect(result.maxTokensClamped).toBe(false);
  });

  it("keeps the allowed fields: system, tools, tool_choice auto, thinking, effort and cache_control", () => {
    const result = policy({
      ...BASE,
      system: [{ type: "text", text: "Be brief.", cache_control: { type: "ephemeral" } }],
      tools: [
        {
          name: "get_page",
          description: "Read the page",
          input_schema: { type: "object", properties: {}, additionalProperties: false },
          strict: true,
          eager_input_streaming: true,
        },
      ],
      tool_choice: { type: "auto", disable_parallel_tool_use: true },
      thinking: { type: "adaptive", display: "summarized" },
      output_config: { effort: "high" },
      cache_control: { type: "ephemeral", ttl: "1h" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body.system).toEqual([
      { type: "text", text: "Be brief.", cache_control: { type: "ephemeral" } },
    ]);
    expect(result.body.tools?.[0]).toMatchObject({ name: "get_page", eager_input_streaming: true });
    expect(result.body.tool_choice).toEqual({ type: "auto", disable_parallel_tool_use: true });
    expect(result.body.thinking).toEqual({ type: "adaptive", display: "summarized" });
    expect(result.body.output_config).toEqual({ effort: "high" });
    expect(result.body.cache_control).toEqual({ type: "ephemeral", ttl: "1h" });
  });

  it("clamps max_tokens to the proxy limit and defaults it when absent", () => {
    const clamped = policy({ ...BASE, max_tokens: 500_000 });
    expect(clamped.ok && clamped.body.max_tokens).toBe(AI_MAX_TOKENS);
    expect(clamped.ok && clamped.maxTokensClamped).toBe(true);
    const absent = policy(BASE);
    expect(absent.ok && absent.body.max_tokens).toBe(16_000);
  });

  it("accepts base64 images in png, jpeg, webp and gif", () => {
    const content = [
      { type: "image", source: { type: "base64", media_type: "image/png", data: "aGk=" } },
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "aGk=" } },
      { type: "image", source: { type: "base64", media_type: "image/webp", data: "aGk=" } },
      { type: "image", source: { type: "base64", media_type: "image/gif", data: "aGk=" } },
      { type: "text", text: "What is this?" },
    ];
    expect(policy({ ...BASE, messages: [{ role: "user", content }] }).ok).toBe(true);
  });

  it("passes conversation history: assistant tool_use, user tool_result and thinking blocks", () => {
    const result = policy({
      ...BASE,
      messages: [
        { role: "user", content: "Make a title" },
        {
          role: "assistant",
          content: [
            { type: "thinking", thinking: "plan", signature: "sig" },
            {
              type: "tool_use",
              id: "toolu_1",
              name: "insert_nodes",
              input: { parentId: null, nodes: [] },
            },
          ],
        },
        {
          role: "user",
          content: [{ type: "tool_result", tool_use_id: "toolu_1", content: '{"ids":[]}' }],
        },
      ],
    });
    expect(result.ok).toBe(true);
  });

  it("passes a fallback marker from an earlier turn", () => {
    const result = policy({
      ...BASE,
      messages: [
        { role: "assistant", content: [{ type: "text", text: "a" }, { type: "fallback" }] },
      ],
    });
    expect(result.ok).toBe(true);
  });

  it("replaces client metadata with the internal user id", () => {
    const result = policy({ ...BASE, metadata: { user_id: "someone@example.com" } });
    expect(result.ok && result.body.metadata).toEqual({ user_id: "user_1" });
  });
});

describe("applyRequestPolicy: refused requests", () => {
  it("requires stream: true", () => {
    const result = policy({ messages: BASE.messages });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toContain("stream");
    expect(policy({ ...BASE, stream: false }).ok).toBe(false);
  });

  it("refuses fields outside the allowlist", () => {
    for (const field of [
      "temperature",
      "top_p",
      "container",
      "service_tier",
      "anthropic_version",
      "mcp_servers",
    ]) {
      const result = policy({ ...BASE, [field]: 1 });
      expect(result.ok, field).toBe(false);
    }
  });

  it("refuses server tools", () => {
    const result = policy({
      ...BASE,
      tools: [{ type: "web_search_20260209", name: "web_search" }],
    });
    expect(result.ok).toBe(false);
  });

  it("refuses tool_choice values other than auto and none", () => {
    expect(policy({ ...BASE, tool_choice: { type: "any" } }).ok).toBe(false);
    expect(policy({ ...BASE, tool_choice: { type: "tool", name: "get_page" } }).ok).toBe(false);
    expect(policy({ ...BASE, tool_choice: { type: "none" } }).ok).toBe(true);
  });

  it("refuses thinking other than adaptive, and unknown efforts", () => {
    expect(policy({ ...BASE, thinking: { type: "enabled", budget_tokens: 2048 } }).ok).toBe(false);
    expect(policy({ ...BASE, output_config: { effort: "ultra" } }).ok).toBe(false);
    expect(policy({ ...BASE, output_config: { format: { type: "json_schema" } } }).ok).toBe(false);
  });

  it("refuses images that are not base64 or not a supported type", () => {
    const url = { type: "image", source: { type: "url", url: "https://example.com/x.png" } };
    const svg = {
      type: "image",
      source: { type: "base64", media_type: "image/svg+xml", data: "aGk=" },
    };
    expect(policy({ ...BASE, messages: [{ role: "user", content: [url] }] }).ok).toBe(false);
    expect(policy({ ...BASE, messages: [{ role: "user", content: [svg] }] }).ok).toBe(false);
  });

  it("refuses documents and unknown content block types", () => {
    const document = {
      type: "document",
      source: { type: "base64", media_type: "application/pdf", data: "aGk=" },
    };
    expect(policy({ ...BASE, messages: [{ role: "user", content: [document] }] }).ok).toBe(false);
  });

  it("refuses a system role inside messages and an empty message list", () => {
    expect(policy({ ...BASE, messages: [{ role: "system", content: "x" }] }).ok).toBe(false);
    expect(policy({ ...BASE, messages: [] }).ok).toBe(false);
  });

  it("refuses bad tool names and oversized tool counts", () => {
    expect(
      policy({ ...BASE, tools: [{ name: "bad name", input_schema: { type: "object" } }] }).ok,
    ).toBe(false);
    const many = Array.from({ length: 41 }, (_, index) => ({
      name: `t${index}`,
      input_schema: { type: "object" },
    }));
    expect(policy({ ...BASE, tools: many }).ok).toBe(false);
  });

  it("explains which field failed", () => {
    const result = policy({ ...BASE, output_config: { effort: "ultra" } });
    expect(!result.ok && result.message).toContain("output_config.effort");
  });
});

describe("applyRequestPolicy: betas", () => {
  it("drops client betas that are not on the allowlist", () => {
    const result = applyRequestPolicy(BASE, {
      model: "claude-opus-5-5",
      userId: "u",
      requestedBetas: ["context-1m-2025-08-07"],
    });
    expect(result.ok && result.betas).toEqual([AI_FALLBACK_BETA]);
  });

  it("parses the anthropic-beta header", () => {
    expect(parseBetaHeader(null)).toEqual([]);
    expect(parseBetaHeader(" a , b ,,")).toEqual(["a", "b"]);
  });
});

describe("quota helpers", () => {
  it("finds the UTC day start and the next reset", () => {
    const now = Date.UTC(2026, 9, 28, 23, 59, 59);
    expect(utcDayStart(now)).toBe(Date.UTC(2026, 9, 28));
    expect(nextUtcMidnight(now).toISOString()).toBe("2026-10-29T00:00:00.000Z");
  });

  it("chooses the limit by plan, and treats unknown plans as free", () => {
    const config = readAiConfig({
      AI_DAILY_REQUESTS_FREE: "5",
      AI_DAILY_REQUESTS_PRO: "50",
    } as never);
    expect(dailyLimitFor("pro", config)).toBe(50);
    expect(dailyLimitFor("free", config)).toBe(5);
    expect(dailyLimitFor("enterprise", config)).toBe(5);
  });
});

describe("config", () => {
  it("uses the defaults when vars are missing or invalid", () => {
    expect(readAiConfig({} as never)).toEqual({
      model: "claude-opus-5-5",
      dailyLimits: { free: 60, pro: 1000 },
    });
    expect(parsePositiveInt("abc", 7)).toBe(7);
    expect(parsePositiveInt("0", 7)).toBe(7);
    expect(parsePositiveInt(" 12 ", 7)).toBe(12);
  });

  it("reads AI_MODEL when set", () => {
    expect(readAiConfig({ AI_MODEL: "claude-sonnet-5-5" } as never).model).toBe(
      "claude-sonnet-5-5",
    );
  });
});

describe("readCappedText", () => {
  it("returns the text when it fits", async () => {
    const request = new Request("https://x.test", { method: "POST", body: "hello" });
    expect(await readCappedText(request, 100)).toBe("hello");
  });

  it("refuses a body over the limit, by its declared length and by counting the stream", async () => {
    const declared = new Request("https://x.test", {
      method: "POST",
      body: "x".repeat(50),
      headers: { "content-length": "50" },
    });
    expect(await readCappedText(declared, 10)).toBeNull();
    const streamed = new Request("https://x.test", { method: "POST", body: "x".repeat(50) });
    expect(await readCappedText(streamed, 10)).toBeNull();
  });

  it("returns an empty string for a request without a body", async () => {
    expect(await readCappedText(new Request("https://x.test", { method: "POST" }), 10)).toBe("");
  });
});

describe("applyRequestPolicy: prompt caching", () => {
  const marker = { type: "ephemeral" };
  const toolUse = { type: "tool_use", id: "toolu_1", name: "get_page", input: {} };
  const turnWithResult = (resultMarker?: Record<string, unknown>) => [
    { role: "user", content: "Make a hero" },
    { role: "assistant", content: [toolUse] },
    {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: "toolu_1",
          content: '{"ok":true}',
          ...(resultMarker ? { cache_control: resultMarker } : {}),
        },
      ],
    },
  ];

  it("passes the moving breakpoint on the last block of a tool_result turn through unchanged", () => {
    const result = policy({
      ...BASE,
      messages: turnWithResult(marker),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const last = result.body.messages.at(-1);
    expect(last?.content).toEqual([
      {
        type: "tool_result",
        tool_use_id: "toolu_1",
        content: '{"ok":true}',
        cache_control: marker,
      },
    ]);
    expect(result.body.messages[0]).toEqual({ role: "user", content: "Make a hero" });
  });

  it("accepts a breakpoint on a text block with a 1-hour ttl", () => {
    const result = policy({
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: "Hi", cache_control: { type: "ephemeral", ttl: "1h" } }],
        },
      ],
      stream: true,
    });
    expect(result.ok).toBe(true);
  });

  it("accepts four breakpoints, the most the API takes", () => {
    const result = policy({
      ...BASE,
      system: [{ type: "text", text: "Stable.", cache_control: marker }],
      tools: [
        {
          name: "get_page",
          input_schema: { type: "object", properties: {} },
          cache_control: marker,
        },
      ],
      messages: turnWithResult(marker),
    });
    expect(result.ok).toBe(true);
  });

  it("refuses more than four breakpoints, counting the top-level one and nested blocks", () => {
    const five = policy({
      ...BASE,
      system: [
        { type: "text", text: "Stable.", cache_control: marker },
        { type: "text", text: "More.", cache_control: marker },
      ],
      tools: [
        {
          name: "get_page",
          input_schema: { type: "object", properties: {} },
          cache_control: marker,
        },
      ],
      messages: turnWithResult(marker),
      cache_control: marker,
    });
    expect(five.ok).toBe(false);
    if (five.ok) return;
    expect(five.message).toContain("At most 4 cache_control breakpoints");
    expect(five.message).toContain("this one has 5");
  });

  it("counts text blocks nested inside a tool_result", () => {
    const nested = policy({
      ...BASE,
      messages: [
        { role: "user", content: "a" },
        { role: "assistant", content: [toolUse] },
        {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: "toolu_1",
              content: [{ type: "text", text: "x", cache_control: marker }],
            },
          ],
        },
      ],
      system: [{ type: "text", text: "1", cache_control: marker }],
      tools: [
        { name: "a", input_schema: { type: "object" }, cache_control: marker },
        { name: "b", input_schema: { type: "object" }, cache_control: marker },
        { name: "c", input_schema: { type: "object" }, cache_control: marker },
      ],
    });
    expect(nested.ok).toBe(false);
  });

  it("refuses a cache_control with a type other than ephemeral", () => {
    const result = policy({
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: "Hi", cache_control: { type: "persistent" } }],
        },
      ],
      stream: true,
    });
    expect(result.ok).toBe(false);
  });
});
