import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vite-plus/test";
import { fixtureCatalog } from "./testing/fixtures";
import { buildSystemPrompt } from "./prompt";
import { parsePartialInsert } from "./partial-json";
import { runAgent, type AgentEvent } from "./run-agent";
import { toolsForMode } from "./tools/schemas";

/*
 * Opt-in live check of the prompt cache, against the real API. It runs only with AI_LIVE_TEST=1,
 * sends one short three-turn tool run at low effort, and prints the usage of every turn. The model
 * is the proxy's default (claude-opus-5-5). The key comes from ANTHROPIC_API_KEY or from
 * apps/server/.dev.vars and is never printed.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const LIVE = process.env["AI_LIVE_TEST"] === "1";
const MODEL = "claude-opus-5-5";

function liveKey(): string | undefined {
  const fromEnv = process.env["ANTHROPIC_API_KEY"]?.trim();
  if (fromEnv) return fromEnv;
  const file = resolve(HERE, "../../../apps/server/.dev.vars");
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^ANTHROPIC_API_KEY=(.*)$/.exec(line.trim());
    if (match) {
      const value = (match[1] ?? "").trim().replace(/^["']|["']$/g, "");
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

describe.skipIf(!LIVE)("runAgent against the real API (AI_LIVE_TEST=1)", () => {
  it("reads the cache on every turn after the first, and the read grows turn over turn", async () => {
    const key = liveKey();
    if (!key) {
      throw new Error(
        "ANTHROPIC_API_KEY is not set in the environment or in apps/server/.dev.vars",
      );
    }
    const client = new Anthropic({ apiKey: key });
    const events: AgentEvent[] = [];
    const result = await runAgent({
      client,
      model: MODEL,
      system: buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "en" }),
      tools: toolsForMode("page"),
      messages: [
        {
          role: "user",
          content:
            // The nonce makes this run's history new, so the writes are measured, not replayed.
            `Run ${randomUUID()}. Call get_page first. When it returns, call get_component_docs for Title. When that returns, reply with the single word OK and call no more tools.`,
        },
      ],
      executeTool: (call) => ({
        content: JSON.stringify({ tool: call.name, ok: true, nodes: [] }),
        isError: false,
      }),
      onEvent: (event) => events.push(event),
      effort: "low",
      maxTokens: 1024,
      maxTurns: 5,
      thinkingDisplay: "omitted",
    });

    const usage = events.filter((event) => event.type === "usage");
    for (const [index, entry] of usage.entries()) {
      if (entry.type !== "usage") continue;
      console.info(
        `turn ${index + 1}: input=${entry.inputTokens} cache_read=${entry.cacheReadInputTokens} ` +
          `cache_write=${entry.cacheCreationInputTokens} output=${entry.outputTokens}`,
      );
    }

    expect(result.error).toBeNull();
    const reads = usage.map((entry) => (entry.type === "usage" ? entry.cacheReadInputTokens : 0));
    // The first turn may read an entry an earlier run wrote, so only the later turns are checked:
    // each reads the conversation so far from the cache, and the read never shrinks.
    const later = reads.slice(1);
    expect(later.length).toBeGreaterThanOrEqual(1);
    expect(later.every((read) => read > 0)).toBe(true);
    expect(later).toEqual([...later].sort((a, b) => a - b));
    // Healthy loop: each later turn writes only what the previous turn added, far less than it reads.
    const writes = usage
      .slice(1)
      .map((entry) => (entry.type === "usage" ? entry.cacheCreationInputTokens : 0));
    writes.forEach((write, index) => expect(write).toBeLessThan(later[index] ?? 0));
  }, 180_000);

  // The ghost preview's input: a streamed insert_nodes call. Run it alone with `-t "ghost preview"`.
  it("streams an insert_nodes input whose partial text places the nodes for the ghost preview", async () => {
    const key = liveKey();
    if (!key)
      throw new Error(
        "ANTHROPIC_API_KEY is not set in the environment or in apps/server/.dev.vars",
      );
    const client = new Anthropic({ apiKey: key });
    const events: AgentEvent[] = [];
    const result = await runAgent({
      client,
      model: MODEL,
      system: buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "en" }),
      tools: toolsForMode("page"),
      messages: [
        {
          role: "user",
          content: `Run ${randomUUID()}. Call insert_nodes once with parentId null and one node of type Title whose props.children is "Live check". Then reply OK and call no more tools.`,
        },
      ],
      executeTool: (call) => ({
        content: JSON.stringify({ tool: call.name, ok: true }),
        isError: false,
      }),
      onEvent: (event) => events.push(event),
      effort: "low",
      maxTokens: 1024,
      maxTurns: 3,
      thinkingDisplay: "omitted",
    });

    expect(result.error).toBeNull();
    const partials = events.flatMap((event) =>
      event.type === "tool_partial" && event.name === "insert_nodes" ? [event.partialJson] : [],
    );
    // Several deltas, each the whole input so far: the text only grows, and each one extends the last.
    expect(partials.length).toBeGreaterThan(1);
    partials.slice(1).forEach((text, index) => {
      expect(text.startsWith(partials[index] ?? "\u0000")).toBe(true);
    });
    const last = partials.at(-1) ?? "";
    expect(parsePartialInsert(last)).toMatchObject({
      parentId: null,
      nodes: [{ type: "Title" }],
    });
    console.info(
      `ghost preview: ${partials.length} tool_partial events, final input ${last.length} chars`,
    );
  }, 180_000);
});
