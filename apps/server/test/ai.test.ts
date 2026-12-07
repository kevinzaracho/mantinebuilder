import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { getDb } from "../src/db/client";
import { aiUsage, user } from "../src/db/schema";
import type { Env } from "../src/env";
import { type Harness, createHarness } from "./helpers/harness";
import { TestClient } from "./helpers/client";
import { clientFor, seedProject, seedUser } from "./projects/fixtures";

/*
 * The Claude proxy against the real Hono app and local D1. The Anthropic API is replaced by a fake
 * `fetch` for api.anthropic.com only: every other URL still goes to the real fetch. The fake records
 * each upstream request so the tests can check what the proxy sent.
 */

const UPSTREAM_KEY = "sk-test-upstream-key";
const realFetch = globalThis.fetch;

const SSE_TEXT = [
  "event: message_start",
  'data: {"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","model":"claude-opus-5-5","content":[],"stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"output_tokens":1}}}',
  "",
  "event: content_block_start",
  'data: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}',
  "",
  "event: content_block_delta",
  'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"pong"}}',
  "",
  "event: content_block_stop",
  'data: {"type":"content_block_stop","index":0}',
  "",
  "event: message_delta",
  'data: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":1}}',
  "",
  "event: message_stop",
  'data: {"type":"message_stop"}',
  "",
  "",
].join("\n");

interface UpstreamCall {
  url: string;
  headers: Headers;
  body: Record<string, unknown>;
}

type UpstreamReply = (call: UpstreamCall) => Response;

let upstreamCalls: UpstreamCall[] = [];
let upstreamReply: UpstreamReply = () => sseResponse();

function sseResponse(): Response {
  return new Response(SSE_TEXT, {
    status: 200,
    headers: { "content-type": "text/event-stream", "request-id": "req_fake_123" },
  });
}

function jsonError(status: number, message: string): Response {
  return new Response(JSON.stringify({ type: "error", error: { type: "api_error", message } }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function installFakeUpstream(): void {
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith("https://api.anthropic.com/")) {
      return realFetch(input, init);
    }
    // The SDK may hand over a Request object or (url, init); read whichever it used.
    const headers = input instanceof Request ? input.headers : new Headers(init?.headers);
    const text = input instanceof Request ? await input.clone().text() : String(init?.body ?? "{}");
    const call: UpstreamCall = {
      url,
      headers: new Headers(headers),
      body: JSON.parse(text) as Record<string, unknown>,
    };
    upstreamCalls.push(call);
    return upstreamReply(call);
  });
}

let counter = 0;

async function editor(
  harness: Harness,
  role: "owner" | "editor" | "viewer" = "editor",
  plan = "free",
) {
  counter += 1;
  const userId = await seedUser(harness, `ai_user_${counter}`);
  await getDb(harness.env).update(user).set({ plan }).where(eq(user.id, userId));
  const projectId = await seedProject(harness, `AI project ${counter}`, [{ userId, role }]);
  const client = await clientFor(harness, userId);
  return { userId, projectId, client, email: `ai_user_${counter}@mantinebuilder.test` };
}

const PROMPT = {
  model: "claude-haiku-5-5",
  max_tokens: 64,
  messages: [{ role: "user", content: "Say pong" }],
  stream: true,
};

function askFor(
  client: TestClient,
  projectId: string,
  body: unknown = PROMPT,
  headers: Record<string, string> = {},
) {
  return client.send("POST", "/api/ai/v1/messages", {
    body,
    headers: { "x-mantinebuilder-project-id": projectId, ...headers },
  });
}

async function usageRows(harness: Harness, userId: string) {
  return getDb(harness.env).select().from(aiUsage).where(eq(aiUsage.userId, userId));
}

describe("AI proxy: access", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({ ANTHROPIC_API_KEY: UPSTREAM_KEY } as unknown as Partial<Env>);
    installFakeUpstream();
  });

  afterEach(() => {
    upstreamCalls = [];
    upstreamReply = () => sseResponse();
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await harness.close();
  });

  it("answers 401 without a session, for the proxy and for usage", async () => {
    const anonymous = new TestClient(harness);
    const proxy = await askFor(anonymous, "any-project");
    expect(proxy.status).toBe(401);
    const usage = await anonymous.get("/api/ai/usage");
    expect(usage.status).toBe(401);
    expect(upstreamCalls).toHaveLength(0);
  });

  it("requires a valid x-mantinebuilder-project-id header", async () => {
    const { client } = await editor(harness);
    const missing = await client.send("POST", "/api/ai/v1/messages", { body: PROMPT });
    expect(missing.status).toBe(400);
    expect(await client.json(missing)).toMatchObject({ code: "AI_PROJECT_REQUIRED" });
    const malformed = await client.send("POST", "/api/ai/v1/messages", {
      body: PROMPT,
      headers: { "x-mantinebuilder-project-id": "not a project id!" },
    });
    expect(malformed.status).toBe(400);
  });

  it("requires editor role on the project", async () => {
    const viewer = await editor(harness, "viewer");
    const response = await askFor(viewer.client, viewer.projectId);
    expect(response.status).toBe(403);
    expect(await viewer.client.json(response)).toEqual({
      error: true,
      message: "Requires editor role",
    });

    const stranger = await editor(harness, "owner");
    const other = await editor(harness, "owner");
    const denied = await askFor(stranger.client, other.projectId);
    expect(denied.status).toBe(403);
    expect(await stranger.client.json(denied)).toEqual({
      error: true,
      message: "Not a member of this project",
    });
    expect(upstreamCalls).toHaveLength(0);
  });

  it("lets an owner through as well as an editor", async () => {
    const owner = await editor(harness, "owner");
    expect((await askFor(owner.client, owner.projectId)).status).toBe(200);
  });

  it("rejects an invalid feature name", async () => {
    const { client, projectId } = await editor(harness);
    const response = await askFor(client, projectId, PROMPT, {
      "x-mantinebuilder-ai-feature": "Page Generate!",
    });
    expect(response.status).toBe(400);
    expect(await client.json(response)).toMatchObject({ code: "AI_BAD_FEATURE" });
  });
});

describe("AI proxy: forwarding", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness({ ANTHROPIC_API_KEY: UPSTREAM_KEY } as unknown as Partial<Env>);
    installFakeUpstream();
  });

  afterEach(() => {
    upstreamCalls = [];
    upstreamReply = () => sseResponse();
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await harness.close();
  });

  it("passes the upstream event stream through unchanged", async () => {
    const { client, projectId } = await editor(harness);
    const response = await askFor(client, projectId);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("request-id")).toBe("req_fake_123");
    expect(await response.text()).toBe(SSE_TEXT);
  });

  it("stores the token counts from the final usage events once the stream ends", async () => {
    const { client, projectId, userId } = await editor(harness);
    const response = await askFor(client, projectId, PROMPT, {
      "x-mantinebuilder-ai-feature": "usage",
    });
    await response.text();

    await vi.waitFor(async () => {
      const rows = await usageRows(harness, userId);
      expect(rows.find((row) => row.feature === "usage")).toMatchObject({
        inputTokens: 10,
        outputTokens: 1,
      });
    });
  });

  it("forwards the moving cache breakpoint on the last block, unchanged", async () => {
    const { client, projectId } = await editor(harness);
    const marker = { type: "ephemeral" };
    const body = {
      model: "claude-opus-5-5",
      max_tokens: 64,
      stream: true,
      system: [{ type: "text", text: "Stable system.", cache_control: marker }],
      tools: [{ name: "get_page", input_schema: { type: "object", properties: {} } }],
      messages: [
        { role: "user", content: [{ type: "text", text: "Make a hero" }] },
        {
          role: "assistant",
          content: [{ type: "tool_use", id: "toolu_1", name: "get_page", input: {} }],
        },
        {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: "toolu_1",
              content: '{"nodes":[]}',
              cache_control: marker,
            },
          ],
        },
      ],
    };
    await askFor(client, projectId, body);
    expect(upstreamCalls).toHaveLength(1);
    const sent = upstreamCalls[0]?.body as {
      system: unknown;
      messages: Array<{ content: unknown }>;
    };
    expect(sent.system).toEqual([{ type: "text", text: "Stable system.", cache_control: marker }]);
    expect(sent.messages.at(-1)?.content).toEqual([
      {
        type: "tool_result",
        tool_use_id: "toolu_1",
        content: '{"nodes":[]}',
        cache_control: marker,
      },
    ]);
    expect(JSON.stringify(sent.messages.slice(0, -1))).not.toContain("cache_control");
  });

  it("refuses a request with more than four cache breakpoints before calling Anthropic", async () => {
    const { client, projectId } = await editor(harness);
    const marker = { type: "ephemeral" };
    const response = await askFor(client, projectId, {
      ...PROMPT,
      cache_control: marker,
      system: [
        { type: "text", text: "a", cache_control: marker },
        { type: "text", text: "b", cache_control: marker },
        { type: "text", text: "c", cache_control: marker },
        { type: "text", text: "d", cache_control: marker },
      ],
    });
    expect(response.status).toBe(400);
    expect(upstreamCalls).toHaveLength(0);
  });

  it("forces the model, adds the refusal fallback, and clamps max_tokens", async () => {
    const { client, projectId, userId, email } = await editor(harness);
    await askFor(client, projectId, { ...PROMPT, model: "claude-haiku-5-5", max_tokens: 500_000 });
    expect(upstreamCalls).toHaveLength(1);
    const call = upstreamCalls[0];
    expect(call?.url.startsWith("https://api.anthropic.com/v1/messages")).toBe(true);
    // The SDK sends its apiKey as a bearer token. The key comes from the Worker secret only.
    expect(call?.headers.get("authorization")).toBe(`Bearer ${UPSTREAM_KEY}`);
    expect(call?.headers.get("anthropic-beta")).toContain("server-side-fallback-2026-07-01");
    expect(call?.body).toMatchObject({
      model: "claude-opus-5-5",
      max_tokens: 32_000,
      fallbacks: "default",
      stream: true,
    });
    // The metadata carries the internal id, never the email address.
    expect(call?.body["metadata"]).toEqual({ user_id: userId });
    expect(JSON.stringify(call?.body)).not.toContain(email);
  });

  it("forwards thinking and effort, and drops fields outside the allowlist", async () => {
    const { client, projectId } = await editor(harness);
    await askFor(client, projectId, {
      ...PROMPT,
      thinking: { type: "adaptive", display: "summarized" },
      output_config: { effort: "high" },
      temperature: 0.2,
    });
    // temperature is not in the allowlist, so the request is refused before the upstream call.
    expect(upstreamCalls).toHaveLength(0);

    await askFor(client, projectId, {
      ...PROMPT,
      thinking: { type: "adaptive", display: "summarized" },
      output_config: { effort: "high" },
    });
    expect(upstreamCalls[0]?.body).toMatchObject({
      thinking: { type: "adaptive", display: "summarized" },
      output_config: { effort: "high" },
    });
  });

  it("refuses bad requests with 400 before calling Anthropic", async () => {
    const { client, projectId } = await editor(harness);
    const bad: unknown[] = [
      { ...PROMPT, stream: false },
      { ...PROMPT, tools: [{ type: "web_search_20260209", name: "web_search" }] },
      { ...PROMPT, tool_choice: { type: "any" } },
      {
        ...PROMPT,
        messages: [
          {
            role: "user",
            content: [{ type: "image", source: { type: "url", url: "https://x.test/a.png" } }],
          },
        ],
      },
      { ...PROMPT, system: undefined, container: "abc" },
    ];
    for (const body of bad) {
      const response = await askFor(client, projectId, body);
      expect(response.status).toBe(400);
      expect(await client.json(response)).toMatchObject({ code: "AI_REQUEST_REJECTED" });
    }
    const notJson = await client.send("POST", "/api/ai/v1/messages", {
      headers: { "x-mantinebuilder-project-id": projectId, "content-type": "application/json" },
    });
    expect(notJson.status).toBe(400);
    expect(upstreamCalls).toHaveLength(0);
  });

  it("answers 413 for a body over 8 MB", async () => {
    const { client, projectId } = await editor(harness);
    const padding = "x".repeat(8 * 1024 * 1024 + 10);
    const response = await client.send("POST", "/api/ai/v1/messages", {
      body: { messages: [{ role: "user", content: padding }], stream: true },
      headers: { "x-mantinebuilder-project-id": projectId },
    });
    expect(response.status).toBe(413);
    expect(await client.json(response)).toMatchObject({ code: "AI_BODY_TOO_LARGE" });
    expect(upstreamCalls).toHaveLength(0);
  });

  it("returns the upstream request id for support", async () => {
    const { client, projectId } = await editor(harness);
    const response = await askFor(client, projectId);
    expect(response.headers.get("Request-Id")).toBe("req_fake_123");
    await response.text();
  });

  it("answers 400 and keeps the quota when Anthropic rejects the request", async () => {
    upstreamReply = () => jsonError(400, "messages.0.content: field required");
    const { client, projectId, userId } = await editor(harness);
    const response = await askFor(client, projectId);
    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      code: "AI_REQUEST_REJECTED",
      message: expect.stringContaining("field required"),
    });
    expect(await usageRows(harness, userId)).toHaveLength(0);
  });

  it("maps an upstream auth failure to 503 without leaking details", async () => {
    upstreamReply = () => jsonError(401, "invalid x-api-key");
    const { client, projectId, userId } = await editor(harness);
    const response = await askFor(client, projectId);
    expect(response.status).toBe(503);
    const body = (await client.json(response)) as { code: string; message: string };
    expect(body.code).toBe("AI_UNAVAILABLE");
    expect(JSON.stringify(body)).not.toContain(UPSTREAM_KEY);
    expect(await usageRows(harness, userId)).toHaveLength(0);
  });

  it("maps an upstream 429 to AI_UPSTREAM_RATE_LIMITED", async () => {
    upstreamReply = () => jsonError(429, "slow down");
    const { client, projectId } = await editor(harness);
    const response = await askFor(client, projectId);
    expect(response.status).toBe(429);
    expect(await client.json(response)).toMatchObject({ code: "AI_UPSTREAM_RATE_LIMITED" });
  }, 30_000);
});

describe("AI proxy: usage and quotas", () => {
  let harness: Harness;
  let burstAllowed = true;

  beforeAll(async () => {
    harness = await createHarness({
      ANTHROPIC_API_KEY: UPSTREAM_KEY,
      AI_DAILY_REQUESTS_FREE: "2",
      AI_DAILY_REQUESTS_PRO: "3",
      AI_RATE_LIMITER: {
        limit: async () => ({ success: burstAllowed }),
      },
    } as unknown as Partial<Env>);
    installFakeUpstream();
  });

  afterEach(() => {
    upstreamCalls = [];
    upstreamReply = () => sseResponse();
    burstAllowed = true;
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await harness.close();
  });

  it("reports usage, limit, plan, model and the reset time", async () => {
    const { client, projectId } = await editor(harness);
    const before = await client.json<Record<string, unknown>>(await client.get("/api/ai/usage"));
    expect(before).toMatchObject({ used: 0, limit: 2, plan: "free", model: "claude-opus-5-5" });
    expect(new Date(String(before["resetAt"])).getTime()).toBeGreaterThan(Date.now());

    expect((await askFor(client, projectId)).status).toBe(200);
    const after = await client.json<Record<string, unknown>>(await client.get("/api/ai/usage"));
    expect(after).toMatchObject({ used: 1, limit: 2 });
  });

  it("stops at the daily limit with AI_QUOTA_EXCEEDED and a reset time", async () => {
    const { client, projectId } = await editor(harness);
    expect((await askFor(client, projectId)).status).toBe(200);
    expect((await askFor(client, projectId)).status).toBe(200);
    const blocked = await askFor(client, projectId);
    expect(blocked.status).toBe(429);
    // The browser SDK would retry a 429 by default. A quota refusal must not be retried.
    expect(blocked.headers.get("x-should-retry")).toBe("false");
    const body = (await client.json(blocked)) as {
      code: string;
      resetAt: string;
      used: number;
      limit: number;
    };
    expect(body).toMatchObject({ error: true, code: "AI_QUOTA_EXCEEDED", used: 2, limit: 2 });
    expect(new Date(body.resetAt).toISOString()).toBe(body.resetAt);
    expect(upstreamCalls).toHaveLength(2);
  });

  it("gives pro users the pro limit", async () => {
    const { client, projectId } = await editor(harness, "editor", "pro");
    for (let index = 0; index < 3; index += 1) {
      expect((await askFor(client, projectId)).status).toBe(200);
    }
    expect((await askFor(client, projectId)).status).toBe(429);
    const usage = await client.json<Record<string, unknown>>(await client.get("/api/ai/usage"));
    expect(usage).toMatchObject({ plan: "pro", limit: 3, used: 3 });
  });

  it("records the feature name from the header", async () => {
    const { client, projectId, userId } = await editor(harness);
    await askFor(client, projectId, PROMPT, { "x-mantinebuilder-ai-feature": "page.edit" });
    const rows = await usageRows(harness, userId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ feature: "page.edit", projectId });
  });

  it("answers 429 AI_RATE_LIMITED when the burst limit is hit", async () => {
    const { client, projectId, userId } = await editor(harness);
    burstAllowed = false;
    const response = await askFor(client, projectId);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(await client.json(response)).toMatchObject({ code: "AI_RATE_LIMITED" });
    expect(upstreamCalls).toHaveLength(0);
    expect(await usageRows(harness, userId)).toHaveLength(0);
  });
});

describe("AI proxy: not configured", () => {
  it("answers 503 when no API key is set", async () => {
    const harness = await createHarness();
    try {
      installFakeUpstream();
      const { client, projectId } = await editor(harness);
      const response = await askFor(client, projectId);
      expect(response.status).toBe(503);
      expect(await client.json(response)).toMatchObject({ code: "AI_NOT_CONFIGURED" });
      expect(upstreamCalls).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
      await harness.close();
    }
  });
});
